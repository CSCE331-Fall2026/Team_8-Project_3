# User Study 1

## Study Goals
- Evaluate how easy it is to learn and use each view of the POS system (Customer, Cashier, Manager, Kitchen).
- Identify friction points in core tasks: placing and editing orders, reviewing reports, changing prices, and checking inventory.
- Gauge participants' confidence and comfort with the system for everyday use.
- Collect prioritized, evidence-based design changes for the next sprint.

## Questions Asked
### Likert-scale
All items use the scale: Strongly disagree, Disagree, Neutral, Agree, Strongly agree (1-5).

**Customer view**

1. [C1] The menu was easy to browse. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
2. [C2] I could easily add and remove items from my order. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
3. [C3] I felt confident my order was placed correctly. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree

**Cashier view**

4. [K1] I could enter an order quickly. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
5. [K2] Fixing a mistake in an order was simple. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
6. [K3] The layout would work well during a busy rush. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree

**Manager view**

7. [M1] The reports were easy to find and understand. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
8. [M2] The reports gave me information useful for running a business. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
9. [M3] Changing a menu price was straightforward. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree

**Kitchen view**

10. [I1] The inventory list was easy to read. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
11. [I2] I could quickly find a specific inventory item. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
12. [I3] The inventory information appeared accurate and up to date. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree

**General (all participants)**

13. [G1] The system was easy to learn without instructions. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
14. [G2] The system looked clean and professional. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree
15. [G3] I would feel comfortable using this system every day. — Strongly disagree, Disagree, Neutral, Agree, Strongly agree

### Open-ended / interview

1. [C4] What, if anything, was confusing or frustrating while placing your order?
2. [C5] What would make ordering faster or easier for you?
3. [K4] Describe any step in taking an order that felt slow or awkward.
4. [K5] What feature would help you most as a cashier?
5. [M4] What information or report do you wish the system provided that it doesn't?
6. [M5] Describe any concerns you have about how prices are changed (for example, accidental changes or lack of confirmation).
7. [I4] What information about inventory was missing or hard to find?
8. [I5] How could this view better support your work in the kitchen?
9. [G4] What did you like most about the system?
10. [G5] What is the one thing you would change first?

## Participant Results & Observations

### Participant A — Customer, not familiar with POS systems (session run by: Vish)
- Likert ratings: C1: 5, C2: 4, C3: 3, G1: 5, G2: 4, G3: 4
- Notable quotes:
  - "I wasn't sure if my order went through after I pressed the final button."
  - "The pictures of the food made choosing really easy."
- Observed behavior (hesitations, errors, friction):
  - Paused for several seconds on the final screen, then tapped the submit button a second time.
  - Looked around the screen for an order number or receipt and did not find one.
  - Browsed and added items quickly with no help.

### Participant B — Customer, POS familiarity not recorded (session run by: Tyler)
- Likert ratings: C1: 3, C2: 2, C3: 2, G1: 3, G2: 3, G3: 1
- Notable quotes:
  - C4 (confusing or frustrating): "Too many options at once"
  - C5 (faster or easier): "Separate windows or something to take you through step by step (choose entrees, then sides, etc)"
  - G4 (liked most): "It worked better than last time"
  - G5 (change first): "Add drop down menus and/or something to take you through step by step through an individual item"
- Observed behavior (hesitations, errors, friction):
  - Not recorded.

### Participant C — Manager, POS familiarity not recorded (session run by: Will)
- Likert ratings: M1: 1, M2: 5, M3: 1, G1: 5, G2: 5, G3: 5
- Notable quotes:
  - M4 (missing info or reports): "We need to be able to change combo prices rather than ingredient prices."
  - M5 (price change concerns): "A toast would be useful for when you click save on the menu item prices."
  - G4 (liked most): "The design is clean and consistent with the rest of the project."
  - G5 (change first): "I would make it so that the columns and fields are organized more cleanly and with more relevant information being shown."
- Observed behavior (hesitations, errors, friction):
  - Not recorded.

### Participant D — Kitchen, POS familiarity not recorded (session run by: Brandon)
- Likert ratings: I1: 4, I2: 5, I3: 5, G1: 5, G2: 5, G3: 5
- Notable quotes:
  - I4 (missing or hard to find): "Well, I can't change anything, so if we run out mid-shift then I won't know until I check myself."
  - I5 (better support for kitchen work): "It'll let me prepare for restocks so that we hopefully don't run out."
  - G4 (liked most): "It's very simple to use, so anyone could learn it quickly."
  - G5 (change first): "The UI is bland"
- Observed behavior (hesitations, errors, friction):
  - Not recorded.

### Participant E — Cashier, very familiar with POS systems (session run by: Arnav)
- Likert ratings: K1: 4, K2: 2, K3: 3, G1: 4, G2: 4, G3: 3
- Notable quotes:
  - "Removing an item after I'd added several others meant going through a few screens."
  - "That would be a problem with a line of people waiting."
  - "The layout is clean, and the buttons are big enough for a touchscreen."
- Observed behavior (hesitations, errors, friction):
  - Entered the first order quickly with no hesitation.
  - Needed multiple taps and a screen change to remove one item, and sighed while doing it.
  - Searched for a "void last item" or undo option and did not find one.

## Proposed Design Moves (prioritized)
| Priority | Proposed change | Evidence / justification | Sprint impact |
|----------|-----------------|--------------------------|---------------|
| 1 | Let managers edit combo prices directly (not just ingredient prices), and reorganize the price table so the most relevant columns and fields come first | Participant C: M3: 1, M1: 1; "We need to be able to change combo prices rather than ingredient prices"; wanted cleaner columns and more relevant information | Large: touches the data model and the manager UI |
| 2 | Replace the single menu screen with a step-by-step ordering flow (entrees, then sides, then drinks) with dropdowns for item options | Participant B: C2: 2, C3: 2; "Too many options at once"; asked for a step-by-step flow twice (C5, G5) | Large: new ordering flow and screens |
| 3 | Add quick order-editing tools for cashiers: a "void last item" button and single-tap item removal | Participant E: K2: 2; needed several screens to remove one item and could not find an undo option | Medium: changes to the order screen flow |
