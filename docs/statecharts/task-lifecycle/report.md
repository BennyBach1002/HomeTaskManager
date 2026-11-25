# TaskLifecycle

TLC reached 65 states and 257 steps. The chart draws 8 states and 13 arrows.
3 states outside the constraints each end a rule's path, and the chart includes them. TLC checks the rules in a state outside the constraints, but it does not explore past it.
The chart does not draw 85 steps that stay in one chart state.

## DoneHasAssignee breaks
The shortest path has 2 steps:
0. Not added yet
1. an admin adds it: Open, nobody on it
2. an admin marks it done in the chat: Done, nobody assigned

## PaymentLinkHolds breaks
The shortest path has 3 steps:
0. Not added yet
1. an admin adds it for someone in the chat: Taken
2. the assignee marks it done and enters the cost: Done
3. someone deletes its payment on Finance: Points at a deleted payment

## ListsMatch breaks
The shortest path has 4 steps:
0. Not added yet
1. an admin adds it: Open, nobody on it
2. someone presses Take: Open, nobody on it
3. an admin assigns it in the chat: Taken
4. a Take pressed while it was open lands: On a task list it should not be on

## Rules that hold
TypeOK, NoDeadlock
