import "./globals.css";
import "./print.css";
import { Tajawal } from "next/font/google";
import type { Metadata, Viewport } from "next";
import SharedSourceSync from "./shared-source-sync";
import PwaRegister from "./pwa-register";
import MobileAppEnhancer from "./mobile-app-enhancer";

const tajawal=Tajawal({subsets:["arabic"],weight:["400","500","700","800","900"],display:"swap"});

export const metadata:Metadata={
  title:{default:"لحوني التعليمية",template:"%s | لحوني التعليمية"},
  description:"منصة تعليمية مدرسية موحدة للإدارة والمعلمين والطلاب",
  applicationName:"لحوني التعليمية",
  manifest:"/manifest.webmanifest?v=2026-mobile-v129",
  appleWebApp:{capable:true,title:"أستاذ لحوني",statusBarStyle:"default"},
  formatDetection:{telephone:false},
  icons:{icon:[{url:"/icons/ostadh-lahooni-192.jpg?v=20261224-brand",sizes:"192x192",type:"image/jpeg"},{url:"/icons/lahooni-identity-320.jpg?v=20261224-brand",sizes:"320x320",type:"image/jpeg"}],shortcut:[{url:"/icons/ostadh-lahooni-192.jpg?v=20261224-brand",sizes:"192x192",type:"image/jpeg"}],apple:[{url:"/icons/lahooni-identity-320.jpg?v=20261224-brand",sizes:"320x320",type:"image/jpeg"}]}
};
export const viewport:Viewport={width:"device-width",initialScale:1,maximumScale:5,viewportFit:"cover",themeColor:"#061d2b",colorScheme:"light"};

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ar" dir="rtl"><body className={tajawal.className}><PwaRegister/><MobileAppEnhancer/><SharedSourceSync/>{children}</body></html>;
}
