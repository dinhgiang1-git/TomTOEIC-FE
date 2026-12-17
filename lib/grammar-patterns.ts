export type GrammarPattern = {
  exampleCount?: number;
  exerciseCount?: number;
  detailsLoaded?: boolean;
  apiPath?: string;
  apiId?: string;
  shortMeaning?: string;
  formula: string;
  explanation: string;
  example: string;
  translation: string;
};

export type GrammarLessonDetail = {
  englishTopic: string;
  summaryLine?: string;
  patterns: GrammarPattern[];
};
