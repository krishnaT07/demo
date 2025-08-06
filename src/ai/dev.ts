import { config } from 'dotenv';
config();

import '@/ai/flows/generate-gig-tags.ts';
import '@/ai/flows/generate-gig-image.ts';
import '@/ai/flows/support-chat-flow.ts';
import '@/ai/flows/generate-gig-description.ts';
import '@/ai/flows/recommend-gigs.ts';
import '@/ai/flows/translate-text.ts';
