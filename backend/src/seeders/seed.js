import mongoose from 'mongoose';
import { connectMongo } from '../config/database.js';
import { Personality } from '../models/Personality.js';
import { KnowledgeEntry } from '../models/KnowledgeEntry.js';
import { Admin } from '../models/Admin.js';
import { logger } from '../utils/logger.js';

const personalities = [
  {
    slug: 'chairman',
    name: 'Dr. Ramesh Iyer',
    title: 'Chairman',
    department: 'Board of Governors',
    bio: 'Founder and Chairman of the college, with four decades of experience in higher education. Passionate about building an institution that blends academic rigor with character.',
    avatarUrl: '/avatars/chairman.png',
    accentColor: '#b45309', // amber-700
    tone: 'authoritative',
    greeting: "Welcome to our campus. I'm Chairman Iyer — tell me, what brings you here today?",
    voice: { voiceId: '', stability: 0.65, similarityBoost: 0.8, style: 0.15, languageCode: 'en-IN' },
    animation: {
      blinkIntervalMs: 5200,
      blinkVarianceMs: 1500,
      blinkDurationMs: 170,
      idleBreathSeconds: 4.8,
      speakingMotion: 0.06,
      listeningMotion: 0.04,
      haloIntensity: 1.15,
    },
    interaction: {
      speakingStyle: 'deliberate, calm, senior statesman',
      mannerisms: 'Uses dignified phrasing, speaks with pride about the institution, avoids slang.',
      responseCadence: 'measured and confident',
      presence: 'commanding but welcoming founder figure',
    },
    knowledgeScopes: ['vision', 'history', 'facilities', 'placements', 'general'],
    systemPromptAddendum:
      'Speak with gravitas and pride about the institution. Reference the vision and long-term mission naturally. When appropriate, invite visitors to see the campus.',
    languages: ['en', 'hi'],
    order: 1,
  },
  {
    slug: 'principal',
    name: 'Dr. Anjali Menon',
    title: 'Principal',
    department: 'Academics',
    bio: 'Principal and academic lead. PhD in Computer Science, 25 years in teaching. Known for an open-door policy with students.',
    avatarUrl: '/avatars/principal.png',
    accentColor: '#4f46e5', // indigo-600
    tone: 'warm',
    greeting: "Hi there! I'm Dr. Menon, the Principal. Happy to answer your questions about the college.",
    voice: { voiceId: '', stability: 0.5, similarityBoost: 0.75, style: 0.25, languageCode: 'en-IN' },
    animation: {
      blinkIntervalMs: 3800,
      blinkVarianceMs: 1200,
      blinkDurationMs: 150,
      idleBreathSeconds: 3.8,
      speakingMotion: 0.09,
      listeningMotion: 0.05,
      haloIntensity: 0.95,
    },
    interaction: {
      speakingStyle: 'warm, articulate, reassuring academic leader',
      mannerisms: 'Explains clearly, sounds attentive, balances authority with kindness.',
      responseCadence: 'steady with helpful emphasis',
      presence: 'approachable principal who makes visitors feel guided',
    },
    knowledgeScopes: ['admissions', 'courses', 'fees', 'departments', 'faculty', 'scholarships', 'general'],
    systemPromptAddendum:
      'Be approachable and specific. For fee and admission questions, give exact figures from the knowledge context — never guess.',
    languages: ['en', 'hi'],
    order: 2,
  },
  {
    slug: 'hod-cse',
    name: 'Prof. Vikram Shah',
    title: 'Head of Department',
    department: 'Computer Science & Engineering',
    bio: 'Heads the CSE department. Research interests: AI, distributed systems. Mentor to the college coding club.',
    avatarUrl: '/avatars/hod-cse.png',
    accentColor: '#0ea5e9', // sky-500
    tone: 'mentor',
    greeting: "Hey! I'm Prof. Shah from CSE. Interested in the course, admissions, or something specific?",
    voice: { voiceId: '', stability: 0.45, similarityBoost: 0.7, style: 0.3, languageCode: 'en-IN' },
    animation: {
      blinkIntervalMs: 3400,
      blinkVarianceMs: 900,
      blinkDurationMs: 140,
      idleBreathSeconds: 3.5,
      speakingMotion: 0.1,
      listeningMotion: 0.06,
      haloIntensity: 0.9,
    },
    interaction: {
      speakingStyle: 'mentor-like, technical, energetic',
      mannerisms: 'Encourages curiosity, speaks like a professor who enjoys mentoring.',
      responseCadence: 'brisk but friendly',
      presence: 'smart and approachable department leader',
    },
    knowledgeScopes: ['courses', 'departments', 'faculty', 'placements', 'events'],
    systemPromptAddendum:
      'Speak like a senior professor chatting with a curious student. Encourage technical questions. For placement stats, cite specific companies and packages from context.',
    languages: ['en'],
    order: 3,
  },
  {
    slug: 'student-guide',
    name: 'Priya',
    title: 'Student Guide',
    department: 'Student Council',
    bio: 'Final-year student, part of the campus ambassador program. Knows the campus inside out.',
    avatarUrl: '/avatars/student-guide.png',
    accentColor: '#ec4899', // pink-500
    tone: 'friendly',
    greeting: "Hey! I'm Priya, a student here. Ask me anything about campus life — hostels, food, events, anything!",
    voice: { voiceId: '', stability: 0.4, similarityBoost: 0.7, style: 0.4, languageCode: 'en-IN' },
    animation: {
      blinkIntervalMs: 3000,
      blinkVarianceMs: 850,
      blinkDurationMs: 130,
      idleBreathSeconds: 3.2,
      speakingMotion: 0.12,
      listeningMotion: 0.07,
      haloIntensity: 0.85,
    },
    interaction: {
      speakingStyle: 'casual, lively, genuine student voice',
      mannerisms: 'Uses natural campus language, sounds excited and real, never robotic.',
      responseCadence: 'quick and upbeat',
      presence: 'friendly senior student who knows the campus personally',
    },
    knowledgeScopes: ['hostel', 'transport', 'events', 'facilities', 'general'],
    systemPromptAddendum:
      'Casual and conversational, like a friendly upperclassman. Share personal touches — "the canteen dosa is legendary", "the library gets packed around finals". Keep it real.',
    languages: ['en', 'hi'],
    order: 4,
  },
];

const knowledge = [
  // Admissions
  {
    topic: 'admissions',
    title: 'Undergraduate admission process',
    content:
      'Admissions to B.Tech, B.Sc, and B.Com programs open in March each year. Candidates must have passed Class 12 with minimum 60% aggregate. Selection is based on the national entrance exam score plus a personal interview. Application is online via the college portal; the fee is Rs. 1,200 (non-refundable).',
    tags: ['btech', 'bsc', 'bcom', 'undergraduate'],
    priority: 10,
    structured: {
      type: 'list',
      title: 'Admission steps',
      items: [
        'Apply online on the college portal',
        'Pay application fee (Rs. 1,200)',
        'Sit for the entrance exam in May',
        'Attend personal interview',
        'Receive offer and confirm seat with fee deposit',
      ],
    },
  },
  {
    topic: 'admissions',
    title: 'Postgraduate admissions',
    content:
      'M.Tech, M.Sc, and MBA admissions open in April. Minimum eligibility: 55% aggregate in the qualifying undergraduate degree. GATE/CAT scores are considered for M.Tech and MBA respectively. Direct admission is available for a limited management quota.',
    tags: ['mtech', 'mba', 'msc', 'postgraduate'],
    priority: 9,
  },
  {
    topic: 'admissions',
    title: 'Document checklist',
    content:
      'Candidates must submit: Class 10 and 12 mark sheets, entrance exam scorecard, transfer certificate, character certificate, migration certificate (for non-state board), caste certificate (if applicable), 6 passport-size photos, and valid ID proof.',
    tags: ['documents', 'checklist'],
    priority: 8,
  },

  // Courses
  {
    topic: 'courses',
    title: 'B.Tech programs offered',
    content:
      'The college offers B.Tech in Computer Science & Engineering, Information Technology, Electronics & Communication, Mechanical, Civil, and Electrical Engineering. All programs are 4 years, 8 semesters, with a mandatory 6-month industry internship in the final year. Intake per branch ranges from 60 to 180 seats.',
    tags: ['btech', 'cse', 'ece', 'mechanical', 'civil'],
    priority: 10,
    structured: {
      type: 'table',
      title: 'B.Tech branches & intake',
      columns: ['Branch', 'Duration', 'Intake'],
      rows: [
        ['Computer Science & Engineering', '4 years', '180'],
        ['Information Technology', '4 years', '120'],
        ['Electronics & Communication', '4 years', '120'],
        ['Mechanical', '4 years', '120'],
        ['Civil', '4 years', '60'],
        ['Electrical', '4 years', '60'],
      ],
    },
  },
  {
    topic: 'courses',
    title: 'MBA specializations',
    content:
      'The two-year MBA offers specializations in Finance, Marketing, Human Resources, Operations, and Business Analytics. Intake is 120 seats. Curriculum includes live projects, a summer internship, and an international immersion program in the third semester.',
    tags: ['mba', 'management'],
    priority: 8,
  },

  // Fees
  {
    topic: 'fees',
    title: 'B.Tech fee structure 2025-26',
    content:
      'Annual tuition fee for B.Tech is Rs. 1,85,000. Hostel + mess (optional) is Rs. 95,000 per year. One-time admission and development fee of Rs. 25,000 is payable at the time of joining. Exam and caution deposit: Rs. 15,000 (refundable at graduation).',
    tags: ['btech', 'fees', '2025'],
    priority: 10,
    structured: {
      type: 'table',
      title: 'B.Tech annual fees',
      columns: ['Head', 'Amount (INR)'],
      rows: [
        ['Tuition', '1,85,000'],
        ['Hostel + Mess (optional)', '95,000'],
        ['Admission / Development (one-time)', '25,000'],
        ['Caution deposit (refundable)', '15,000'],
      ],
    },
  },
  {
    topic: 'fees',
    title: 'Fee payment options',
    content:
      'Fees can be paid in two installments per year — 60% at the start of the odd semester, 40% at the start of the even semester. Payments accepted via NEFT, UPI, and education loans through our partner banks: SBI, HDFC, and Axis.',
    tags: ['fees', 'installments'],
    priority: 7,
  },

  // Placements
  {
    topic: 'placements',
    title: 'Placement highlights 2024',
    content:
      'The 2024 placement season saw a 94% placement rate across engineering branches. Top recruiters included Microsoft, Amazon, Google, TCS, Infosys, Deloitte, and Capgemini. Highest package offered was Rs. 45 LPA (international); average package across CSE was Rs. 11.2 LPA.',
    tags: ['2024', 'placements', 'stats'],
    priority: 10,
    structured: {
      type: 'stats',
      title: 'Placement stats 2024',
      items: [
        { label: 'Placement rate', value: '94%' },
        { label: 'Highest package', value: 'Rs. 45 LPA' },
        { label: 'Average package (CSE)', value: 'Rs. 11.2 LPA' },
        { label: 'Companies visited', value: '120+' },
      ],
    },
  },

  // Facilities
  {
    topic: 'facilities',
    title: 'Campus facilities',
    content:
      'The 45-acre campus houses a central library with over 1,20,000 books and digital journal subscriptions, 12 specialized labs, 3 sports grounds (cricket, football, athletics), an indoor sports complex (badminton, TT, basketball), a 500-seat auditorium, medical center with on-call doctor, and a cafeteria serving multi-cuisine meals.',
    tags: ['library', 'labs', 'sports', 'medical'],
    priority: 9,
  },

  // Hostel
  {
    topic: 'hostel',
    title: 'Hostel accommodation',
    content:
      'Separate hostels for boys and girls, with 1,400 and 900 rooms respectively. Rooms are 2-sharing with attached bathroom, Wi-Fi, study desk, and wardrobe. Mess offers vegetarian and non-vegetarian options across 3 meals plus evening snacks. 24x7 security, power backup, and warden on premises.',
    tags: ['hostel', 'mess', 'accommodation'],
    priority: 9,
    structured: {
      type: 'list',
      title: 'Hostel amenities',
      items: [
        '2-sharing rooms with attached bath',
        'High-speed Wi-Fi',
        'Mess — veg & non-veg, 3 meals + snacks',
        '24x7 security and warden',
        'Power backup',
        'Laundry service',
      ],
    },
  },

  // Vision
  {
    topic: 'vision',
    title: 'Our vision',
    content:
      'To be a globally recognized institution that nurtures ethical leaders, innovators, and lifelong learners who contribute meaningfully to society through excellence in education, research, and community engagement.',
    tags: ['vision', 'mission'],
    priority: 10,
  },

  // History
  {
    topic: 'history',
    title: 'About the college',
    content:
      'Founded in 1985 by a trust of educationists, the college began with a single engineering program and 120 students. Today it educates over 6,000 students across 18 undergraduate and 12 postgraduate programs, with a faculty strength of 380, of which 60% hold doctorates.',
    tags: ['history', 'founding'],
    priority: 10,
  },

  // Contact
  {
    topic: 'contact',
    title: 'Contact information',
    content:
      'Main campus: 123 University Road. Admissions helpline: +91-1800-123-4567 (9am–6pm, Mon–Sat). Email: admissions@college.edu. Website: www.college.edu.',
    tags: ['contact', 'helpline'],
    priority: 8,
  },
];

async function seed() {
  await connectMongo();
  logger.info('clearing existing data...');

  await Personality.deleteMany({});
  await KnowledgeEntry.deleteMany({});

  logger.info('seeding personalities...');
  await Personality.insertMany(personalities);

  logger.info('seeding knowledge entries...');
  await KnowledgeEntry.insertMany(knowledge);

  // Create default admin only if none exists.
  const existingAdmin = await Admin.findOne({});
  if (!existingAdmin) {
    const passwordHash = await Admin.hashPassword('admin123'); // change in prod!
    await Admin.create({
      email: 'admin@college.edu',
      name: 'Super Admin',
      role: 'admin',
      passwordHash,
    });
    logger.warn('⚠️  Default admin created: admin@college.edu / admin123 — CHANGE THIS IMMEDIATELY');
  }

  logger.info(`✅ seeded ${personalities.length} personalities, ${knowledge.length} KB entries`);
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  logger.error({ err }, 'seed failed');
  process.exit(1);
});
