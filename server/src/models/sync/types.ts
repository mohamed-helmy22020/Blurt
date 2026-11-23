export type ChangeRecord = {
  seq: number;
  type: "thought.created" | "thought.deleted";
  thoughtId: string;
  createdAt: string;
};
