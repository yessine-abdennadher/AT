import { Category } from "../models/Category.js";

export const listActiveCategories = () => Category.find({ isActive: true }).sort({ order: 1 });

export const createCategoryRecord = (payload) => Category.create(payload);

export const updateCategoryRecord = (id, payload) =>
  Category.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
