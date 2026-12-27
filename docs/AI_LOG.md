# AI development log

Five activities done in the Code0 (CodeZero) VS Code extension, with Claude Code as its agent. Claude, outside Code0, wrote the task briefs and most of the tests, and helped review the results.

## Activity 1: Reading bank and UPI messages (T2)

- **What I asked Code0:** read `docs/tasks/T2.md`, explain how it would read three message formats, and wait for approval.
- **What it suggested:** a list with one pattern per format, so a fourth format is one more entry. Unknown messages become errors and never repeat the message text, because it could contain an OTP.
- **What was wrong, and what changed:** when two messages were pasted on one line, the second payment disappeared without an error. A check for this was added, but it still missed messages starting `Rs. 90` or `INR 90`, and the task report wrongly said those were covered. After that fix, Code0 pointed out one more possible gap it had not been able to test. Testing showed it was real: two card messages became one wrong payment.
- **What I checked myself:** I pasted a UPI message and a card message on one line in the Import page. It added nothing and told me that line 1 seemed to contain more than one message.
- **Final outcome:** all of these cases now give an error, and each has a test.
- **Screenshot:**

  ![Two messages on one line are reported as an error](screenshots/check-1-two-messages-on-one-line.png)

## Activity 2: Finding duplicates (T3)

- **What I asked Code0:** implement the five duplicate rules in `docs/PLAN.md` as one pure function, without changing them.
- **What it suggested:** a small function that compares two payments, with each rule labelled. A certain duplicate always wins over an unsure one. It also asked where hidden duplicates should be skipped.
- **What was wrong, and what changed:** nothing had to be fixed. Its report listed ten inputs where the rules give a surprising result, such as a card payment that the bank posts two days late. I kept the rules and listed that case as a known limitation.
- **What I checked myself:** After importing Asha's bank CSV, I pasted her four messages. One payment was added, one was hidden as a duplicate, one was waiting for my review, and the OTP message on line 4 was skipped.
- **Final outcome:** the sample files give one certain duplicate, one to review and one new payment, as planned.
- **Screenshot:**

  ![One new payment, one duplicate, one to review and one unreadable line](screenshots/check-2-duplicates-found.png)

## Activity 3: Imports and the private inbox (T5)

- **What I asked Code0:** build T5 to T7 under one approved plan, with the difficult decisions already written in `docs/tasks/T5-T7.md`.
- **What it suggested:** save the import first so its file hash claims the file, then save the payments, and remove both if saving fails.
- **What was wrong, and what changed:** a payment brought back from the duplicates could not be hidden again. Code0 found this later, while writing the full story test, and reported it instead of working around it. It is now fixed.
- **What I checked myself:** I uploaded `asha-bank.csv`, which added 6 payments and listed line 8 as unreadable. When I uploaded the same file again, it was refused with "This file has already been imported."
- **Final outcome:** a failed import can be repeated, and nobody can see another person's inbox.
- **Screenshot:**

  ![The same file is refused the second time](screenshots/check-3-same-file-refused.png)

## Activity 4: Balances and a security review (T7)

- **What I asked Code0:** calculate balances and suggested payments, then have its Security Reviewer check that nobody can see or change other people's data.
- **What it suggested:** calculate balances from the expenses every time instead of storing them, so the two can never disagree.
- **What was wrong, and what changed:** the review found that a bank description could show a reference or phone number to the group. Code0 fixed it and added a test. The review also noted that a person can record paying more than they owe. I kept that and listed it as a limitation.
- **What I checked myself:** I joined the group from a second account in a private window and shared a ₹1,350 bill between the two people. Each share was ₹675, and the second account showed "You owe ₹675.00".
- **Final outcome:** the balances match the worked example in `docs/PLAN.md`.
- **Screenshot:**

  ![A bill of 1,350 rupees split between two people](screenshots/check-4-bill-split-in-half.png)

## Activity 5: The website (T8 to T10)

- **What I asked Code0:** build the login, group, import, inbox and sharing pages from `docs/tasks/T8-T11.md`, without adding packages.
- **What it suggested:** one place for the logged-in user, one shared way to load data with loading, error and empty states, and buttons that are disabled while saving.
- **What was wrong, and what changed:** it said clearly that it had not seen the pages in a browser. Checking them showed small problems, such as words cut in half on a phone and examples that broke in the middle of a number. These were fixed afterwards with Claude, outside Code0.
- **What I checked myself:** I opened the group page at the size of a Pixel 9 Pro and shared a second bill of ₹2,400. The balance changed to ₹1,875, which is half of both bills, and nothing was cut off.
- **Final outcome:** the whole flow works in a browser, from import to "Mark as paid".
- **Screenshot:**

  ![The group page at phone size](screenshots/check-5-phone-size.png)
