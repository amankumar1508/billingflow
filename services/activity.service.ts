import { ActivityLogModel, type ActivityEntityType } from "@/models";

export async function logActivity(params: {
  entityType: ActivityEntityType;
  entityId: string;
  action: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  await ActivityLogModel.create({
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    summary: params.summary,
    metadata: params.metadata ?? {},
  });
}

export async function getRecentActivities(limit = 15) {
  return ActivityLogModel.find().sort({ createdAt: -1 }).limit(limit).lean();
}
