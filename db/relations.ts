import { relations } from "drizzle-orm";
import { bookings, cottages, cottagePhotos, reviews } from "./schema";

export const cottagesRelations = relations(cottages, ({ many }) => ({
  photos: many(cottagePhotos),
  bookings: many(bookings),
  reviews: many(reviews),
}));

export const cottagePhotosRelations = relations(cottagePhotos, ({ one }) => ({
  cottage: one(cottages, {
    fields: [cottagePhotos.cottageId],
    references: [cottages.id],
  }),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  cottage: one(cottages, {
    fields: [bookings.cottageId],
    references: [cottages.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  cottage: one(cottages, {
    fields: [reviews.cottageId],
    references: [cottages.id],
  }),
}));
