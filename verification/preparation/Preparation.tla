-------------------------- MODULE Preparation --------------------------
EXTENDS TLC
CONSTANTS Owners, Values
OwnerSymmetry == Permutations(Owners)
VARIABLES owner, page, saved, confirmed, draft, hint, reading, late

vars == <<owner, page, saved, confirmed, draft, hint, reading, late>>
ui == <<owner, page, draft, hint, reading>>
Empty == [kind |-> "none", source |-> owner, value |-> 0]
Reply(k, v) == [kind |-> k, source |-> owner, value |-> v]
Visible == IF draft # 0 THEN draft ELSE hint

Init == /\ owner \in Owners
        /\ page = "home" /\ saved = [o \in Owners |-> 0] /\ confirmed = saved
        /\ draft = 0 /\ hint = 0 /\ reading = FALSE /\ late = Empty

\* Carry one arbitrarily selected obsolete reply across any number of sessions.
Outstanding == {late}
               \cup (IF reading THEN {Reply("read", saved[owner])} ELSE {})
               \cup (IF page = "waiting" THEN {Reply("evaluate", draft)} ELSE {})

Enter(p) == /\ page = "home" /\ p \in {"preparation", "once"}
            /\ page' = p /\ reading' = (p = "once")
            /\ draft' = IF p = "preparation" THEN saved[owner] ELSE 0
            /\ UNCHANGED <<owner, saved, confirmed, hint, late>>

Reset(o) == /\ owner' = o /\ page' = "home" /\ late' \in Outstanding
            /\ draft' = 0 /\ hint' = 0 /\ reading' = FALSE
            /\ UNCHANGED <<saved, confirmed>>
Leave == /\ page # "home" /\ Reset(owner)
Switch == \E o \in Owners \ {owner} : Reset(o)
ResumeEmpty == /\ page = "home" /\ page' = "once"
               /\ UNCHANGED <<owner, saved, confirmed, draft, hint, reading, late>>

Edit == /\ page \in {"preparation", "once"} /\ draft' \in Values
        /\ UNCHANGED <<owner, page, saved, confirmed, hint, reading, late>>
Save == /\ page = "preparation" /\ draft # 0
        /\ saved' = [saved EXCEPT ![owner] = draft]
        /\ confirmed' = [confirmed EXCEPT ![owner] = draft]
        /\ page' = "home" /\ draft' = 0
        /\ UNCHANGED <<owner, hint, reading, late>>

ReadCurrent == /\ reading /\ reading' = FALSE /\ hint' = saved[owner]
               /\ UNCHANGED <<owner, page, saved, confirmed, draft, late>>
Submit == /\ page = "once" /\ Visible # 0
          /\ page' = "waiting" /\ draft' = Visible
          /\ UNCHANGED <<owner, saved, confirmed, hint, reading, late>>
Finish == /\ page = "waiting" /\ page' \in {"result", "once"}
          /\ UNCHANGED <<owner, saved, confirmed, draft, hint, reading, late>>
EditResult == /\ page = "result" /\ page' = "once"
              /\ UNCHANGED <<owner, saved, confirmed, draft, hint, reading, late>>

DeliverLate == /\ late.kind # "none" /\ late' = Empty
               /\ UNCHANGED ui
               /\ UNCHANGED <<saved, confirmed>>

Next == (\E p \in {"preparation", "once"} : Enter(p))
        \/ Leave \/ Switch \/ ResumeEmpty \/ Edit \/ Save \/ ReadCurrent
        \/ Submit \/ Finish \/ EditResult \/ DeliverLate
Spec == Init /\ [][Next]_vars

Types == /\ owner \in Owners /\ saved \in [Owners -> Values \cup {0}]
         /\ page \in {"home", "preparation", "once", "waiting", "result"}
         /\ {draft, hint, late.value} \subseteq Values \cup {0}
         /\ late.source \in Owners /\ late.kind \in {"none", "read", "evaluate"}
         /\ reading \in BOOLEAN
SessionCleared == page = "home" => draft = 0 /\ hint = 0 /\ ~reading
SubmittedValue == page \in {"waiting", "result"} => draft \in Values
OnlyExplicitSave == saved = confirmed
SaveTargetsOwner == [][saved' = saved \/
                       (page = "preparation" /\ page' = "home" /\ draft # 0 /\
                        saved' = [saved EXCEPT ![owner] = draft])]_vars
StaleIsInert == [][(late.kind # "none" /\ late'.kind = "none") =>
                    UNCHANGED <<ui, saved>>]_vars
ReadKeepsDraft == [][(reading /\ ~reading' /\ page' = page /\ owner' = owner) =>
                      UNCHANGED draft]_vars
=============================================================================
