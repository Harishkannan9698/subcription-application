import { env } from '../config/env.js';
import { getStripeClient } from '../config/stripe.js';
import { StripeEvent } from '../models/StripeEvent.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import {
  sendPaymentFailedEmail,
  sendPaymentSuccessEmail,
  sendSubscriptionCanceledEmail,
  sendSubscriptionCreatedEmail,
  sendSubscriptionRenewedEmail,
} from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import {
  syncInvoiceFromStripe,
  syncSubscriptionFromStripe,
} from '../services/stripeSyncService.js';

/**
 * POST /api/webhooks/stripe
 * MUST receive the raw Buffer body (mounted with express.raw BEFORE express.json).
 * Verifies Stripe signature and processes events idempotently via StripeEvent.
 */
export async function handleStripeWebhook(req, res) {
  if (!env.stripeWebhookSecret) {
    return res.status(503).json({
      success: false,
      message: 'Stripe webhook secret is not configured in backend/.env.',
      error: { code: 'WEBHOOK_SECRET_MISSING', statusCode: 503 },
    });
  }

  const signature = req.headers['stripe-signature'];
  if (!signature || !Buffer.isBuffer(req.body)) {
    return res.status(400).json({
      success: false,
      message: 'Missing Stripe signature header or raw request body.',
      error: { code: 'INVALID_WEBHOOK_SIGNATURE', statusCode: 400 },
    });
  }

  let stripe;
  let event;

  try {
    stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      env.stripeWebhookSecret
    );
  } catch (error) {
    console.warn(`[WEBHOOK] Signature verification failed: ${error.message}`);
    return res.status(400).json({
      success: false,
      message: `Webhook signature verification failed: ${error.message}`,
      error: { code: 'INVALID_WEBHOOK_SIGNATURE', statusCode: 400 },
    });
  }

  // Idempotency guard: store the Stripe event ID before processing side effects.
  // Allow retrying events whose previous processing attempt explicitly ended in "failed".
  let eventRecord;
  try {
    eventRecord = await StripeEvent.create({
      stripeEventId: event.id,
      type: event.type,
      status: 'processing',
    });
  } catch (error) {
    if (error.code === 11000) {
      const reclaimed = await StripeEvent.findOneAndUpdate(
        { stripeEventId: event.id, status: 'failed' },
        { $set: { status: 'processing' } },
        { returnDocument: 'after' }
      );
      if (!reclaimed) {
        return res.status(200).json({
          received: true,
          duplicate: true,
          eventId: event.id,
        });
      }
      eventRecord = reclaimed;
    } else {
      console.error(`[WEBHOOK] Failed to record event ${event.id}: ${error.message}`);
      return res.status(500).json({ received: false, message: 'Event tracking failed.' });
    }
  }

  try {
    const object = event.data.object;

    switch (event.type) {
      case 'checkout.session.completed': {
        if (object.mode === 'subscription' && object.subscription) {
          const subscriptionId =
            typeof object.subscription === 'string'
              ? object.subscription
              : object.subscription.id;
          const stripeSub = await stripe.subscriptions.retrieve(subscriptionId);
          await syncSubscriptionFromStripe(stripeSub, object.metadata?.userId || null);
        }
        break;
      }

      case 'customer.subscription.created': {
        const subDoc = await syncSubscriptionFromStripe(object);
        if (subDoc) {
          if (subDoc.status === 'trialing') {
            createNotification({
              userId: subDoc.user,
              type: 'trial_ending',
              title: '7-day free trial started',
              message: `Your ${subDoc.planId} trial is active${subDoc.trialEnd ? ` until ${new Date(subDoc.trialEnd).toISOString().slice(0, 10)}` : ''}.`,
              link: '/customer/subscription',
              idempotencyKey: `notif-${event.id}-trial_started`,
            });
          }
          const userDoc = await User.findById(subDoc.user).select('name email');
          if (userDoc?.email) {
            sendSubscriptionCreatedEmail({
              user: userDoc,
              subscription: subDoc,
              eventId: event.id,
            }).catch((err) =>
              console.warn(`[WEBHOOK EMAIL] subscription_created failed: ${err.message}`)
            );
          }
        }
        break;
      }

      case 'customer.subscription.updated': {
        await syncSubscriptionFromStripe(object);
        break;
      }

      case 'customer.subscription.deleted': {
        const subDoc = await syncSubscriptionFromStripe(object);
        if (subDoc) {
          createNotification({
            userId: subDoc.user,
            type: 'subscription_canceled',
            title: 'Subscription canceled',
            message: `Your ${subDoc.planId} subscription has ended.`,
            link: '/pricing',
            idempotencyKey: `notif-${event.id}-sub_canceled`,
          });
          const userDoc = await User.findById(subDoc.user).select('name email');
          if (userDoc?.email) {
            sendSubscriptionCanceledEmail({
              user: userDoc,
              subscription: subDoc,
              eventId: event.id,
            }).catch((err) =>
              console.warn(`[WEBHOOK EMAIL] subscription_canceled failed: ${err.message}`)
            );
          }
        }
        break;
      }

      case 'invoice.paid': {
        const invDoc = await syncInvoiceFromStripe(object, stripe);
        if (invDoc && invDoc.amountPaid > 0) {
          createNotification({
            userId: invDoc.user,
            type:
              object.billing_reason === 'subscription_cycle'
                ? 'subscription_renewed'
                : 'payment_succeeded',
            title:
              object.billing_reason === 'subscription_cycle'
                ? 'Subscription renewed'
                : 'Payment succeeded',
            message: `Invoice ${invDoc.invoiceNumber || invDoc.stripeInvoiceId} (${invDoc.currency.toUpperCase()} ${invDoc.amountPaid.toFixed(2)}) has been paid.`,
            link: '/customer/billing',
            idempotencyKey: `notif-${event.id}-invoice_paid`,
          });
          const userDoc = await User.findById(invDoc.user).select('name email');
          if (userDoc?.email) {
            sendPaymentSuccessEmail({
              user: userDoc,
              invoice: invDoc,
              eventId: event.id,
            }).catch((err) =>
              console.warn(`[WEBHOOK EMAIL] payment_success failed: ${err.message}`)
            );

            if (object.billing_reason === 'subscription_cycle') {
              const subDoc = invDoc.subscription
                ? await Subscription.findById(invDoc.subscription)
                : null;
              sendSubscriptionRenewedEmail({
                user: userDoc,
                subscription: subDoc,
                invoice: invDoc,
                eventId: event.id,
              }).catch((err) =>
                console.warn(`[WEBHOOK EMAIL] subscription_renewed failed: ${err.message}`)
              );
            }
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invDoc = await syncInvoiceFromStripe(object, stripe);
        if (invDoc) {
          createNotification({
            userId: invDoc.user,
            type: 'payment_failed',
            title: 'Payment failed',
            message: `Payment for invoice ${invDoc.invoiceNumber || invDoc.stripeInvoiceId} could not be processed. Please update your payment method.`,
            link: '/customer/billing',
            idempotencyKey: `notif-${event.id}-payment_failed`,
          });
          const userDoc = await User.findById(invDoc.user).select('name email');
          if (userDoc?.email) {
            sendPaymentFailedEmail({
              user: userDoc,
              invoice: invDoc,
              eventId: event.id,
            }).catch((err) =>
              console.warn(`[WEBHOOK EMAIL] payment_failed failed: ${err.message}`)
            );
          }
        }
        break;
      }

      case 'invoice.finalized':
      case 'invoice.voided':
      case 'invoice.marked_uncollectible': {
        await syncInvoiceFromStripe(object, stripe);
        break;
      }

      default:
        // Unhandled event types are acknowledged cleanly so Stripe stops retrying them.
        break;
    }

    eventRecord.status = 'processed';
    eventRecord.processedAt = new Date();
    await eventRecord.save();

    return res.status(200).json({
      received: true,
      eventId: event.id,
      type: event.type,
    });
  } catch (error) {
    eventRecord.status = 'failed';
    await eventRecord.save();
    console.error(`[WEBHOOK] Error handling ${event.type} (${event.id}): ${error.message}`);
    return res.status(500).json({
      received: false,
      message: 'Webhook handler failed; Stripe may retry.',
    });
  }
}

