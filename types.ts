
export interface Module {
  id: string;
  sessionDate: string;
  sessionType: 'Lecture' | 'TA Lecture' | 'Discussion' | 'Exam' | 'Project';
  title: string;
  duration: string;
  objective: string;
  details?: string;
  status: 'locked' | 'current' | 'completed';
  progress?: number;
}

export interface GradingPolicy {
  activity: string;
  percentage: string;
}

export interface Roadmap {
  subject: string;
  dailyTime: string;
  language: string;
  title: string;
  description: string;
  modules: Module[];
  gradingPolicy: GradingPolicy[];
}

export interface Resource {
  title: string;
  uri: string;
  snippet?: string;
}

export interface QuizItem {
  question: string;
  type: 'MULTIPLE_CHOICE' | 'FILL_IN_BLANKS';
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export interface MindMapNode {
  label: string;
  description: string;
  children?: MindMapNode[];
}

export interface Lesson {
  moduleId: string;
  title: string;
  content: string;
  studyNotes: string;
  culturalAnalogy: string; // Region-specific metaphor
  visualPrompt: string;
  audioScript: string;
  imageUrl?: string;
  shareImageUrl?: string; // Vertical 9:16 image for WhatsApp
  shareSummary: string; // Punchy local language summary
  resources: Resource[]; // Citations
  quiz: QuizItem[];
  mindMap: MindMapNode;
  handsOnProject?: {
    title: string;
    description: string;
    deliverable: string;
  };
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export enum AppState {
  ONBOARDING = 'ONBOARDING',
  GENERATING_ROADMAP = 'GENERATING_ROADMAP',
  ROADMAP = 'ROADMAP',
  LESSON = 'LESSON',
  LOADING_LESSON = 'LOADING_LESSON',
  LIVE_SESSION = 'LIVE_SESSION'
}
