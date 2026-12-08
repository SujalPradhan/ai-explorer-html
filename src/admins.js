const ADMINS = new Set([
  "chanda.akshayratna@straive.com",
  "rajat.sanan@straive.com",
  "pradhansujal23@gmail.com",
  "sujal.rajpradhan@straive.com",
  "23f2004759@ds.study.iitm.ac.in",
]);

export const isAdmin = (email) => ADMINS.has(String(email ?? "").trim().toLowerCase());
