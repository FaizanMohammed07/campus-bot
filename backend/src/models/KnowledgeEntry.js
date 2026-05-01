import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Knowledge entries are the ground truth the LLM is grounded on. They're
 * topic-tagged so the retrieval layer can filter by the active personality's
 * knowledgeScopes. Content is kept short (<= ~500 tokens) so multiple entries
 * can be stuffed into a single prompt without blowing context.
 */
const knowledgeEntrySchema = new Schema(
  {
    topic: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
      enum: [
        'admissions',
        'courses',
        'fees',
        'departments',
        'faculty',
        'facilities',
        'events',
        'placements',
        'hostel',
        'transport',
        'scholarships',
        'contact',
        'vision',
        'history',
        'general',
      ],
    },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true, maxlength: 4000 },

    // Free-form tags for finer retrieval (e.g. "B.Tech", "CSE", "2025")
    tags: [{ type: String, lowercase: true, trim: true, index: true }],

    // Structured payload for UI panels (rendered as cards, tables, etc.)
    structured: { type: Schema.Types.Mixed, default: null },

    language: { type: String, default: 'en', index: true },
    priority: { type: Number, default: 0, index: true }, // higher = surfaced first

    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

knowledgeEntrySchema.index({ topic: 1, active: 1, priority: -1 });
// Text index powers lightweight keyword retrieval without needing a vector DB.
// For better recall, swap in embeddings later — this is a clean place to do it.
knowledgeEntrySchema.index({ title: 'text', content: 'text', tags: 'text' });

export const KnowledgeEntry = mongoose.model('KnowledgeEntry', knowledgeEntrySchema);
