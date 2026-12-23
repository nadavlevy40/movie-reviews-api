import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMovie extends Document {
  title: string;
  description: string;
  releaseYear: number;
  genres: string[];
  director: string;
  actors: string[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const nonEmptyTrimmedStringArray = {
  validator(values: string[]): boolean {
    return (
      Array.isArray(values) &&
      values.length > 0 &&
      values.every((value) => typeof value === 'string' && value.trim().length > 0)
    );
  },
  message: 'Must be a non-empty array of non-empty strings',
};

const movieSchema = new Schema<IMovie>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    releaseYear: {
      type: Number,
      required: true,
      min: 1888,
      index: true,
    },
    genres: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      required: true,
      validate: nonEmptyTrimmedStringArray,
      index: true,
    },
    director: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    actors: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      required: true,
      validate: nonEmptyTrimmedStringArray,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

export const Movie = mongoose.model<IMovie>('Movie', movieSchema);
