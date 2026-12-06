var CACHE = "datang-quiz-v5";
var ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.webmanifest",
  "./data/2020.js",
  "./data/2021.js",
  "./data/2022.js",
  "./data/2023.js",
  "./data/2024.js",
  "./data/2025.js",
  "./images/2020/q36.jpg",
  "./images/2020/q37.jpg",
  "./images/2020/q38.jpg",
  "./images/2020/q39.jpg",
  "./images/2020/q40.jpg",
  "./images/2020/data-1.jpg",
  "./images/2020/data-2.jpg",
  "./images/2021/q36.jpg",
  "./images/2021/q37.jpg",
  "./images/2021/q38.jpg",
  "./images/2021/q39.jpg",
  "./images/2021/q40.jpg",
  "./images/2021/m1.jpg",
  "./images/2021/m2.jpg",
  "./images/2022/q36.jpg",
  "./images/2022/q37.jpg",
  "./images/2022/q38.jpg",
  "./images/2022/q39.jpg",
  "./images/2022/q40.jpg",
  "./images/2022/m1.jpg",
  "./images/2022/m2.jpg",
  "./images/2023/q36.jpg",
  "./images/2023/q37.jpg",
  "./images/2023/q38.jpg",
  "./images/2023/q39.jpg",
  "./images/2023/q40.jpg",
  "./images/2023/d2.jpg",
  "./images/2024/q36.jpg",
  "./images/2024/q37.jpg",
  "./images/2024/q38.jpg",
  "./images/2024/q39.jpg",
  "./images/2024/q40.jpg",
  "./images/2024/q59.jpg",
  "./images/2024/m1a.jpg",
  "./images/2024/m1b.jpg",
  "./images/2024/m2.jpg",
  "./images/2025/q46.jpg",
  "./images/2025/q47.jpg",
  "./images/2025/m2-1.jpg",
  "./images/2025/m2-2.jpg",
  "./images/2025/m3-1.jpg",
  "./images/2025/m3-2.jpg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () {
      return caches.match("./index.html");
    });
  }));
});
