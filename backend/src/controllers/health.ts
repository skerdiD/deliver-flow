import type { RequestHandler } from "express";
import { getHealth } from "../services/health.js";
export const health: RequestHandler = (_request, response) => {
  response.status(200).json(getHealth());
};
