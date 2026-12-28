import type { Request, Response } from "express";
import { scanAndCreatePaymentNotifications } from "../services/notifications/payment-notifications.js";
export async function paymentNotifications(
  _request: Request,
  response: Response,
) {
  response.json(await scanAndCreatePaymentNotifications());
}
