# FeedbackPro launch video: YouTube upload sheet

## 1. Create the channel (one time)
- Create it as a **Brand Account** on youtube.com: profile picture → Settings → "Create a new channel". Use a Brand Account rather than a personal channel so other people can manage it and it isn't tied to one person's login.
- Name: **FeedbackPro**. Handle: `@feedbackpro` (or `@feedbackpro.io` if taken).
- Profile picture: the FeedbackPro logo. Banner: 2560×1440 (can come later).
- About: "FeedbackPro is an all-in-one customer feedback platform. Design branded surveys in minutes, collect responses by QR code, SMS, email, WhatsApp or offline Android tablet kiosks, and act on live NPS and satisfaction insights." Link: https://feedbackpro.io
- If you sign in with an S-Tech Google Workspace account and YouTube is blocked, a Workspace admin has to enable YouTube for that account first.

## 2. Main video (16:9)
- File: `feedbackpro-feedbackpro-intro-1080p.mp4`
- Title: **FeedbackPro in 70 Seconds | Customer Feedback Surveys, NPS & Offline Tablet Kiosk**
- Thumbnail: `feedbackpro-feedbackpro-intro-Thumbnail.png`
- Description:

```
Collect feedback everywhere. Act on it anywhere.

FeedbackPro lets you design a branded survey in minutes, share it by QR code, SMS, email or WhatsApp, or run it on an Android tablet kiosk at your reception — even offline. Then track live responses, NPS and satisfaction, and schedule reports for your team.

Try FeedbackPro free for 1 month — no credit card required, 100 responses included:
https://feedbackpro.io/?utm_source=youtube&utm_medium=video&utm_campaign=launch

Android kiosk app: https://play.google.com/store/apps/details?id=com.stech.feedbackpro

0:00 Why customer feedback gets lost
0:12 Design a branded survey
0:21 Share by QR, SMS, email, WhatsApp or tablet
0:29 Works offline with kiosk mode
0:37 Live results, NPS and scheduled reports
0:46 Built to move fast
0:59 Start your free trial
```

- Tags: customer feedback software, survey software, NPS, net promoter score, customer satisfaction survey, feedback kiosk, offline survey app, QR code survey, WhatsApp survey, Pakistan, FeedbackPro
- Audience: **No, it's not made for kids**
- Captions: Subtitles → Upload file → "With timing" → `feedbackpro-intro-captions.en.srt` (language: English)
- Playlist: create "FeedbackPro Product Videos"
- Visibility: **Public**. Copy the ID from the link (the part after `watch?v=`).

## 3. YouTube Short (9:16)
- File: `feedbackpro-feedbackpro-intro-Tall.mp4` (69 s, well within the Shorts limit)
- Title: **Collect customer feedback everywhere — even offline #shorts**
- Same captions file and the same link in the description.
- Copy the ID from the link (the part after `/shorts/`).

## 4. Turn it on in the website
Paste both IDs into `lib/introVideo.ts` (`youtubeId`, `shortsId`) and set `uploadDate` to the publish date. Then deploy. The play buttons on the homepage hero and the search markup appear automatically.

The square cut (`...-Square.mp4`) is for LinkedIn and Facebook feeds, not YouTube.
