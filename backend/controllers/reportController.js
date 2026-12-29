import {
  ACTIVITY_COLUMNS,
  CHURN_COLUMNS,
  CUSTOMER_COLUMNS,
  REVENUE_COLUMNS,
  SUBSCRIPTION_COLUMNS,
  getActivityExportCursor,
  getActivityReport,
  getChurnExportCursor,
  getChurnReport,
  getCustomerExportCursor,
  getCustomerReport,
  getRevenueExportCursor,
  getRevenueReport,
  getSubscriptionExportCursor,
  getSubscriptionReport,
  parseReportFilters,
} from '../services/reportService.js';
import { streamCsvResponse } from '../utils/csvGenerator.js';

function resolveFiltersOrError(req, res) {
  const filters = parseReportFilters(req.query);
  if (filters.error) {
    res.status(400).json({
      success: false,
      message: filters.error,
      error: { code: 'INVALID_REPORT_FILTER', statusCode: 400 },
    });
    return null;
  }
  return filters;
}

function createPreviewHandler(fetcher, reportType) {
  return async (req, res, next) => {
    try {
      const filters = resolveFiltersOrError(req, res);
      if (!filters) return;
      const data = await fetcher(filters);
      return res.status(200).json({
        success: true,
        message: `${reportType} report retrieved.`,
        data: {
          reportType,
          generatedAt: new Date().toISOString(),
          ...data,
        },
      });
    } catch (error) {
      return next(error);
    }
  };
}

function createExportHandler(cursorFetcher, columns, reportName) {
  return async (req, res, next) => {
    try {
      const filters = resolveFiltersOrError(req, res);
      if (!filters) return;
      const rowIterable = await cursorFetcher(filters);
      await streamCsvResponse(res, {
        reportName,
        columns,
        rowIterable,
      });
    } catch (error) {
      return next(error);
    }
  };
}

export const customersReport = createPreviewHandler(getCustomerReport, 'customers');
export const subscriptionsReport = createPreviewHandler(
  getSubscriptionReport,
  'subscriptions'
);
export const revenueReport = createPreviewHandler(getRevenueReport, 'revenue');
export const churnReport = createPreviewHandler(getChurnReport, 'churn');
export const activityReport = createPreviewHandler(getActivityReport, 'activity');

export const exportCustomersCsv = createExportHandler(
  getCustomerExportCursor,
  CUSTOMER_COLUMNS,
  'customers-report'
);
export const exportSubscriptionsCsv = createExportHandler(
  getSubscriptionExportCursor,
  SUBSCRIPTION_COLUMNS,
  'subscriptions-report'
);
export const exportRevenueCsv = createExportHandler(
  getRevenueExportCursor,
  REVENUE_COLUMNS,
  'revenue-report'
);
export const exportChurnCsv = createExportHandler(
  getChurnExportCursor,
  CHURN_COLUMNS,
  'churn-report'
);
export const exportActivityCsv = createExportHandler(
  getActivityExportCursor,
  ACTIVITY_COLUMNS,
  'activity-report'
);

