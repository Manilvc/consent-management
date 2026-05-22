export interface ConsentTrendPoint {
  date: string;
  granted: number;
  withdrawn: number;
}

export interface FormsByStatus {
  active: number;
  draft: number;
  in_review: number;
  deactivated: number;
}
