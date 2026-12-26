import { normalizeLocale } from "./locales.mjs";

const activityTypes = {
  vi: { Visit: "THAM QUAN", Walk: "ĐI BỘ", Transit: "DI CHUYỂN", Cafe: "CÀ PHÊ", Lunch: "ĂN TRƯA", Dinner: "BỮA TỐI", Show: "BIỂU DIỄN", Festival: "LỄ HỘI", Relax: "THƯ GIÃN", Break: "NGHỈ", Reservation: "ĐẶT CHỖ", FlightBooking: "ĐẶT VÉ MÁY BAY", Meet: "TẬP TRUNG" },
  en: { Visit: "VISIT", Walk: "WALK", Transit: "TRANSIT", Cafe: "CAFE", Lunch: "LUNCH", Dinner: "DINNER", Show: "SHOW", Festival: "FESTIVAL", Relax: "RELAX", Break: "BREAK", Reservation: "RESERVATION", FlightBooking: "FLIGHT BOOKING", Meet: "MEET" },
  ja: { Visit: "観光", Walk: "徒歩", Transit: "移動", Cafe: "カフェ", Lunch: "ランチ", Dinner: "夕食", Show: "ショー", Festival: "フェス", Relax: "休憩", Break: "休憩", Reservation: "予約", FlightBooking: "航空券予約", Meet: "集合" },
};

Object.assign(activityTypes.vi, { Film: "QUAY PHIM / CHỤP ẢNH", Buffer: "THỜI GIAN ĐỆM", Rest: "NGHỈ", Picnic: "DÃ NGOẠI", Indoor: "TRONG NHÀ" });
Object.assign(activityTypes.en, { Film: "FILM / PHOTOS", Buffer: "BUFFER TIME", Rest: "REST", Picnic: "PICNIC", Indoor: "INDOORS" });
Object.assign(activityTypes.ja, { Film: "動画・写真撮影", Buffer: "予備時間", Rest: "休憩", Picnic: "ピクニック", Indoor: "屋内" });

export const translateActivityType = (locale, type) => Object.hasOwn(activityTypes[normalizeLocale(locale)], type)
  ? activityTypes[normalizeLocale(locale)][type] : type;
