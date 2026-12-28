export const SITE = {
  name: "The Top Interview",
  shortName: "TTI",
  /** Other ways people write the name, most preferred first. Used in structured data. */
  alternateNames: ["TheTopInterview", "thetopinterview", "द टॉप इंटरव्यू", "thetopinterview.com"],
  tagline: "News From The Ground. Voices That Matter.",
  mission:
    "Our mission is to bring authentic stories from the ground to the audience, give people a voice, and present news with accuracy, transparency and responsibility.",
  url: "https://www.thetopinterview.com",
  podcastBrand: "The Top Interview Podcasts",
  email: "4792sanjay@gmail.com",
  newsTipEmail: "tips@thetopinterview.in",
  phone: "+91 8052937423",
  whatsapp: "+91 8052937423",
  address: "Tamkuhi Raj (New Tehsil Gate, Near TVS Agency), District Kushinagar, Uttar Pradesh, India",
  mapUrl: "https://www.google.com/maps/place/26%C2%B041'21.5%22N+84%C2%B010'07.0%22E/@26.689297,84.1660231,17z/data=!3m1!4b1!4m4!3m3!8m2!3d26.689297!4d84.168598?hl=en&entry=ttu&g_ep=EgoyMDI2MDkxNi4wIKXMDSoASAFQAw%3D%3D",
  mapQuery: "26.689297,84.168598",
  workingHours: "Monday – Saturday, 10:00 AM – 7:00 PM IST",
};

export const DEPARTMENTS = [
  {
    key: "editorial",
    label: "Editorial Team",
    description: "News, ground reports, stories, corrections and reporting.",
    department: "News Tip",
  },
  {
    key: "podcast",
    label: "Podcast Team",
    description: "Podcast guests, interviews and collaborations.",
    department: "Podcast",
  },
  {
    key: "advertising",
    label: "Advertising Team",
    description: "Advertisements, sponsorships and partnerships.",
    department: "Advertising",
  },
  {
    key: "careers",
    label: "Careers Team",
    description: "Jobs, internships and freelance opportunities.",
    department: "Careers",
  },
] as const;

export const MAIN_NAV = [
  { label: "Home", href: "/", key: "home" },
  { label: "Ground Reports", href: "/ground-reports", key: "groundReports" },
  { label: "News", href: "/news", key: "news" },
  { label: "Interviews", href: "/interviews", key: "interviews" },
  { label: "Podcasts", href: "/podcasts", key: "podcasts" },
  { label: "Videos", href: "/videos", key: "videos" },
  { label: "Special Reports", href: "/special-reports", key: "specialReports" },
  { label: "Categories", href: "/category", key: "categories" },
  { label: "About", href: "/about", key: "about" },
  { label: "Contact Us", href: "/contact", key: "contactUs" },
] as const;

export const MOBILE_NAV = [
  { label: "Home", href: "/", icon: "home" },
  { label: "News", href: "/news", icon: "newspaper" },
  { label: "Videos", href: "/videos", icon: "play" },
  { label: "Podcasts", href: "/podcasts", icon: "mic" },
  { label: "Search", href: "/search", icon: "search" },
] as const;

export const CATEGORIES = [
  "Ground Reports",
  "Breaking News",
  "Local News",
  "National News",
  "Interviews",
  "Special Reports",
  "Public Issues",
  "Politics",
  "Education",
  "Technology",
  "Business",
  "Entertainment",
  "Sports",
  "Crime & Safety",
  "Social Issues",
  "Trending Stories",
] as const;

export const SOCIAL_LINKS = [
  { label: "YouTube", href: "https://www.youtube.com/@Thetopenterview", icon: "youtube" },
  { label: "Instagram", href: "https://www.instagram.com/thetopinterview?stkn=eDJ0ZGYyZWlvb3Jv", icon: "instagram" },
  { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61563485900732", icon: "facebook" },
  { label: "Facebook Podcast India", href: "https://www.facebook.com/profile.php?id=61578201522086", icon: "facebook" },
  { label: "X / Twitter", href: "https://x.com/thetopinterview", icon: "twitter" },
  { label: "WhatsApp Channel", href: "https://whatsapp.com/channel/thetopinterview", icon: "whatsapp" },
  { label: "Telegram", href: "https://t.me/thetopinterview", icon: "telegram" },
];

export const PODCAST_PLATFORMS = [
  { label: "YouTube", icon: "youtube" },
  { label: "Spotify", icon: "spotify" },
  { label: "Apple Podcasts", icon: "apple" },
];

export const TIP_CATEGORIES = [
  "Local Issue",
  "Breaking News",
  "Corruption",
  "Education",
  "Road/Infrastructure",
  "Crime/Safety",
  "Public Problem",
  "Other",
] as const;

export const POPULAR_SEARCHES = [
  "Lucknow drainage",
  "Patna flyover",
  "Sugarcane payment",
  "Jaipur water tanker",
  "NEET coaching hostel",
  "Delhi Metro Phase 4",
];

export const CONTACT_DEPARTMENTS = [
  "General Enquiry",
  "News Tip",
  "Ground Report",
  "Interview Request",
  "Podcast",
  "Advertising",
  "Partnership",
  "Careers",
  "Press / Media",
  "Feedback",
  "Correction",
  "Other",
] as const;
