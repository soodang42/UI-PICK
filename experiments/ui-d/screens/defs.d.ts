declare module '*.webp' { const path:string; export default path }
declare module '*.css' {}
declare module 'studio:registry' {export const extensions:any[];export const widgets:Record<string,any>;export const SettingsPart:any; export const settings:any[]; export const extra:Record<string,any>;export const entries:any[];export const parts:any[];export const Part:any}

declare module '*.svg' {const path:string; export default path}
declare module '*.png' {const path:string; export default path}
