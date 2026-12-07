import { City } from "../models/City.js";

export const listCities = ({ activeOnly = false } = {}) => {
  const filter = activeOnly ? { isActive: true } : {};
  return City.find(filter).sort({ order: 1, name: 1 });
};

export const createCityRecord = (payload) => City.create(payload);

export const updateCityRecord = (id, payload) =>
  City.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
