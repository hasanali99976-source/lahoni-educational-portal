import "./globals.css";
import "./print.css";
import { Tajawal } from "next/font/google";
import type { Metadata, Viewport } from "next";
import SharedSourceSync from "./shared-source-sync";
import PwaRegister from "./pwa-register";
import MobileAppEnhancer from "./mobile-app-enhancer";
import PortalAnthem from "./portal-anthem";

const tajawal=Tajawal({subsets:["arabic"],weight:["400","500","700","800","900"],display:"swap",variable:"--portal-tajawal"});

export const metadata:Metadata={
  title:{default:"منصة بيت الموهبة والإبداع",template:"%s | منصة بيت الموهبة والإبداع"},
  description:"منصة تعليمية مدرسية موحدة للإدارة والمعلمين والطلاب",
  applicationName:"منصة بيت الموهبة والإبداع",
  manifest:"/manifest.webmanifest?v=2026-mobile-v130-brand",
  appleWebApp:{capable:true,title:"منصة بيت الموهبة والإبداع",statusBarStyle:"default"},
  formatDetection:{telephone:false},
  icons:{icon:[{url:"/icons/bait-almawhiba-64.png?v=20261225",sizes:"64x64",type:"image/png"},{url:"/favicon.ico?v=20261225-bait-brand",sizes:"16x16 32x32 48x48 64x64",type:"image/x-icon"}],shortcut:"/favicon.ico?v=20261225-bait-brand",apple:[{url:"/icons/bait-almawhiba-180.png?v=20261225",sizes:"180x180",type:"image/png"}]}
};
export const viewport:Viewport={width:"device-width",initialScale:1,maximumScale:5,viewportFit:"cover",themeColor:"#061d2b",colorScheme:"light"};

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ar" dir="rtl"><body className={`${tajawal.className} ${tajawal.variable}`}><PwaRegister/><MobileAppEnhancer/><SharedSourceSync/>{children}<PortalAnthem/></body></html>;
}
