import type {NextConfig} from "next";
const config: NextConfig = {poweredByHeader:false,
  // Unsplash photographs are hotlinked through their CDN, as the Unsplash guidelines require.
  images:{remotePatterns:[{protocol:"https",hostname:"images.unsplash.com",pathname:"/photo-*"}]},
  async redirects(){return [
    {source:"/welcome",destination:"/",permanent:false},
    {source:"/how-it-works",destination:"/protocol",permanent:false},
    {source:"/about",destination:"/protocol",permanent:false},
    {source:"/developers/:path+",destination:"/developers",permanent:false},
  ]},
  async headers(){return [{source:"/:path*",headers:[
  {key:"X-Content-Type-Options",value:"nosniff"},
  {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
  {key:"X-Frame-Options",value:"DENY"},
  {key:"Content-Security-Policy",value:"frame-ancestors 'none'; base-uri 'self'; object-src 'none'"},
  {key:"Strict-Transport-Security",value:"max-age=31536000; includeSubDomains"},
  {key:"Permissions-Policy",value:"microphone=(self), camera=(self), geolocation=()"}]}]}};
export default config;
