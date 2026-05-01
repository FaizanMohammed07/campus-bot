import mongoose from 'mongoose';

const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    // Optional audio artifact (URL or base64 reference) for playback replay.
    audioUrl: { type: String, default: null },
    // Optional structured payload rendered as UI cards alongside the message.
    structured: { type: Schema.Types.Mixed, default: null },
    latencyMs: { type: Number, default: null },
    tokensIn: { type: Number, default: null },
    tokensOut: { type: Number, default: null },
    model: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const conversationSchema = new Schema(
  {
    sessionId: { type: String, required: true, index: true },
    personalityId: { type: Schema.Types.ObjectId, ref: 'Personality', required: true, index: true },
    language: { type: String, default: 'en' },

    messages: { type: [messageSchema], default: [] },

    // Rolling summary of older turns, generated when message count exceeds the
    // window limit. Keeps long conversations coherent without bloating prompts.
    summary: { type: String, default: '' },

    // Lightweight analytics — populated by the analytics job.
    metadata: {
      userAgent: { type: String, default: '' },
      kioskId: { type: String, default: '' },
      startedAt: { type: Date, default: Date.now },
      endedAt: { type: Date, default: null },
      turnCount: { type: Number, default: 0 },
      sentimentScore: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

conversationSchema.index({ createdAt: -1 });
conversationSchema.index({ 'metadata.kioskId': 1, createdAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
