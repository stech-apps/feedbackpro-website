// FeedbackPro launch video (Marketing/Video/fbp-intro). Hosted on the FeedbackPro YouTube channel.
// Paste the IDs after uploading: the part after "watch?v=" (wide) and after "/shorts/" (tall).
// While youtubeId is empty, the video button, player and search markup stay hidden.
export const INTRO_VIDEO = {
  youtubeId: "Oqcm9VTYoS0", // 16:9 main video — youtube.com/@feedbackproio
  shortsId: "9BZu8QhLKpo", // 9:16 Short, played full-height on phones
  title: "FeedbackPro in 70 seconds — collect feedback everywhere, act on it anywhere",
  description:
    "See how FeedbackPro lets you design a branded survey in minutes, collect responses by QR code, SMS, email, WhatsApp or an offline Android tablet kiosk, and track NPS and satisfaction live.",
  uploadDate: "2026-12-02", // YouTube publish date
  duration: "PT1M9S",
};

export const hasIntroVideo = () => INTRO_VIDEO.youtubeId.length > 0;
