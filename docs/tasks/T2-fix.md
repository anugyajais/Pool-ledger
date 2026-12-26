# T2 fix: second message on one line

A valid message followed on the same line by a second one starting `Rs. 90`, `rs.90` or `INR 90` is still accepted, and the second payment is lost without an error.

In `server/src/pipeline/parseSms.js`:
1. Set `MESSAGE_START` to `/\b(?:Rs\.?|INR) ?\d/gi`.
2. In all three patterns, replace the final `-.+$` with `-[A-Za-z][A-Za-z ]*$`, so a bank signature can only be letters and spaces.
3. Update any comments that no longer match.

Then add one test for each of the three cases, correct point 3 under "Inputs that could still surprise us" in `T2-report.md`, and run `npm test -- t2` and `npm run lint`. Do not commit.
