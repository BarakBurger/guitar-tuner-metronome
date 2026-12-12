# PrimeTestLab

The tester service used to satisfy Google Play's closed-testing rule: production access
needs **at least 12 testers opted in, running for at least 14 days**. PrimeTestLab supplies
the testers; the 14 days are real calendar days and cannot be shortened.

- **Setup page for this app:** https://primetestlab.com/user/testing/app/P01061009/setup
- **App slot:** `P01061009`
- **Account:** cmeinbarak@gmail.com (the same Google account as Play Console)
- **Tester group:** `prime-testers-online@googlegroups.com`

That group address is the whole tester list. In Play Console it lives as an email list named
`prime-testers-online` under the app's closed testing track. Do NOT paste the 125 individual
addresses from the older `primetestlab` list: the group is the current way and it is one line.

## The six steps the wizard asks for

1. Add the Google Group to the track
2. Select all countries
3. Send your changes to Google, from Publishing overview in Play Console
4. Testing link
5. App access
6. Pricing

Steps 1 to 3 were done on 2026-12-12. Step 3 is the Play review itself, so steps 4 onwards
wait for Google to approve: the opt-in link that step 4 wants only exists once the closed
track is live. Play Console says the link "will be shown here when you publish your app".

See also PLAY.md for the upload scripts, and note that a **draft app can only hold draft
releases**, so nothing is testable until that first Google review passes.
