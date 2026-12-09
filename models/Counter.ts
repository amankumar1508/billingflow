import { Model, Schema, model, models } from "mongoose";

export interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const CounterModel =
  (models.Counter as Model<ICounter>) ?? model<ICounter>("Counter", counterSchema);
