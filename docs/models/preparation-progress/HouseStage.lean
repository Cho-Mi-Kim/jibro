import Std

def houseStage (progress : Nat) : Nat :=
  if progress < 20 then 1 else if progress < 40 then 2
  else if progress < 70 then 3 else if progress < 100 then 4 else 5

theorem stage_monotone (a b : Nat) (h : a ≤ b) : houseStage a ≤ houseStage b := by
  unfold houseStage
  split <;> split <;> (repeat' split) <;> omega

theorem final_stage (p : Nat) (h : p ≤ 100) : houseStage p = 5 ↔ p = 100 := by
  unfold houseStage
  repeat' split
  all_goals omega

def main : IO Unit := do
  IO.println (String.join ((List.range 101).map fun p => toString (houseStage p)))
