import { body } from 'express-validator';
import { PLANS, VALID_BILLING_INTERVALS } from '../config/plans.js';

const validPlanIds = PLANS.map((plan) => plan.id);

export const planSelectionValidator = [
  body('planId')
    .trim()
    .toLowerCase()
    .notEmpty()
    .withMessage('planId is required.')
    .isIn(validPlanIds)
    .withMessage(`planId must be one of: ${validPlanIds.join(', ')}.`),
  body('billingInterval')
    .trim()
    .toLowerCase()
    .notEmpty()
    .withMessage('billingInterval is required.')
    .isIn(VALID_BILLING_INTERVALS)
    .withMessage(`billingInterval must be one of: ${VALID_BILLING_INTERVALS.join(', ')}.`),
];

