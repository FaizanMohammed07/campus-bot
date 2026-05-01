import mongoose from 'mongoose';

const { Schema } = mongoose;

const animationSchema = new Schema(
  {
    blinkIntervalMs: { type: Number, default: 4200, min: 1500, max: 12000 },
    blinkVarianceMs: { type: Number, default: 1400, min: 0, max: 6000 },
    blinkDurationMs: { type: Number, default: 160, min: 80, max: 500 },
    idleBreathSeconds: { type: Number, default: 4, min: 2, max: 8 },
    speakingMotion: { type: Number, default: 0.08, min: 0.02, max: 0.2 },
    listeningMotion: { type: Number, default: 0.05, min: 0.02, max: 0.15 },
    haloIntensity: { type: Number, default: 0.9, min: 0.2, max: 1.5 },
  },
  { _id: false }
);

const interactionSchema = new Schema(
  {
    speakingStyle: { type: String, default: '' },
    mannerisms: { type: String, default: '' },
    responseCadence: { type: String, default: '' },
    presence: { type: String, default: '' },
  },
  { _id: false }
);

const personalitySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    department: { type: String, trim: true },

    bio: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    accentColor: { type: String, default: '#6366f1' },

    tone: {
      type: String,
      enum: ['formal', 'friendly', 'warm', 'authoritative', 'mentor'],
      default: 'friendly',
    },
    greeting: { type: String, default: 'Hello! How can I help you today?' },

    voice: {
      voiceId: { type: String, default: '' },
      stability: { type: Number, default: 0.5, min: 0, max: 1 },
      similarityBoost: { type: Number, default: 0.75, min: 0, max: 1 },
      style: { type: Number, default: 0.0, min: 0, max: 1 },
      languageCode: { type: String, default: 'en' },
    },

    animation: { type: animationSchema, default: () => ({}) },
    interaction: { type: interactionSchema, default: () => ({}) },

    knowledgeScopes: [{ type: String, lowercase: true, trim: true }],
    systemPromptAddendum: { type: String, default: '' },
    languages: [{ type: String, default: ['en'] }],

    order: { type: Number, default: 0, index: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

personalitySchema.index({ active: 1, order: 1 });

export const Personality = mongoose.model('Personality', personalitySchema);
