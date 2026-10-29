---
target: home page
total_score: 23
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:D:\\Work\\152AuCo\\HomeManager\\src\\pages\\home\\HomePage.jsx"
target_fingerprint: "sha256:0ae1ebf4114d5ffd701b90106038022e7a47f95e06101b327e414b6fa6d21e04"
target_path: "D:\\Work\\152AuCo\\HomeManager\\src\\pages\\home\\HomePage.jsx"
timestamp: 2026-10-29T11-07-41Z
slug: src-pages-home-homepage-jsx
---
Method: dual-agent (A: design-review subagent · B: detector subagent)

# Critique: Home page (src/pages/home/HomePage.jsx)

Score 23/40 (Acceptable). Heuristics: 1=3, 2=2, 3=3, 4=2, 5=3, 6=3, 7=2, 8=2, 9=2, 10=1.

## Design Specificity Verdict
LLM: largely interchangeable FlyonUI dashboard; only the tagline is household-specific; no family presence on Home.
Detector: static scan clean (0). Rendered overlay: 12 anti-patterns (contrast 3.3:1 badges, 3.6:1 links, 4.4:1 primary button; 9.28px nav labels; greeting 12px from edge; Inter 100%). False positives: overused-font, viewport-edge, overlay overflow.

## Overall Impression
Tidy and structurally sound with good AI-card states, but template-like and answers the wrong question first. Biggest opportunity: household-first hero (what needs attention, who is on it).

## Priority Issues
- [P1] No error state: failed loads look like zeros / "all done" (harden).
- [P1] Sample Electricity/Water data presented as real; "Demo" label mislocated (clarify).
- [P1] Mobile stack buries the household's tasks below ~500px of stats (layout).
- [P2] Static tagline "150-152 is calm, affluent, and on track today." reads as leaked dev text (clarify).
- [P2] Contrast failures, 9.28px nav labels, small touch targets, undifferentiated delta badges (polish).

## Persona Red Flags
Casey: tasks below fold, small links outside thumb zone, 30px bell, tiny text, no quick actions.
Jordan: unexplained tagline/"Demo"/"—", no next step on empty states, icon-only status.
Sam: contrast fails, long link names on stat cards, AI icon lacks aria, color-only unread dot.

## Minor Observations
Dead home-screen class; user.profilePicture without ?.; stray {" "} in h1; commented console.log; key on inner div; email shown in header; hover lift on phone; no "N more" on available tasks; duplicate chat links; DESIGN.md documents light/teal while Home renders black/violet.

## Questions
What does each family member need in the first 400px? Should sample-data cards be on Home? What is the one-sentence true-state hero? Is the six-theme system worth the drift?
