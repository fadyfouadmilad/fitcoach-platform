const subscriptionService = require('../services/subscriptionService');
const coachController = require('./coachController');
const { sendSuccess, sendError } = require('../utils/response');

/**
 * PUT /api/v1/subscriptions/client/:clientId
 *
 * Accepts the payload sent by the coach panel
 *   { start_date, end_date, cycle, status, nutritionPlan, trainingGoals }
 * and, for older callers, the plan-based payload
 *   { planType, durationDays, price }.
 */
const updateSubscription = async (req, res) => {
  try {
    const coachId = req.user.id;
    const { clientId } = req.params;
    const body = req.body || {};
    const isPlanPayload = body.planType !== undefined || body.durationDays !== undefined;

    if (!isPlanPayload) {
      // Coach panel payload: date range + cycle + status (+ nutrition/goal notes)
      await subscriptionService.ensureCoachAssignment(coachId, clientId);
      req.params.id = clientId;
      return coachController.updateClientSubscription(req, res);
    }

    const { planType, durationDays, price } = body;
    const data = await subscriptionService.updateSubscription({
      coachId,
      clientId,
      planType,
      durationDays: parseInt(durationDays, 10) || 30,
      price: Number(price) || 0
    });

    return sendSuccess(res, data, 'Client subscription updated successfully');
  } catch (error) {
    console.error('Controller updateSubscription error:', error);
    return sendError(res, error.message || 'Failed to update subscription', error.statusCode || 500);
  }
};

module.exports = {
  updateSubscription
};
