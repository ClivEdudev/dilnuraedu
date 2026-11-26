/* The website's name and look in ONE place. Change the name here and every page follows.
   (We have not chosen the final name yet: "Dilnura Edu" is a placeholder.) */
window.SITE = {
  name: "Dilnura Edu",                 /* ← the site name */
  short: "DE",                         /* two letters for the little logo */
  teacher: "Dilnura",                  /* how the dashboard greets the teacher */
  book: "Navigate A1 Beginner",
  room: "Room 1",                      /* the room shared with Clive */
  partner: "Clive"                     /* the other teacher who uses the room */
};
(function (S) {
  /* put the name into the page title and into any element marked data-site */
  const fill = () => {
    document.querySelectorAll("[data-site]").forEach(el => { el.textContent = S[el.getAttribute("data-site")] || S.name; });
    if (document.title.includes("{site}")) document.title = document.title.replace("{site}", S.name);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();
})(window.SITE);
