/** 步驟截圖在 run 目錄內的相對路徑（補零兩位；emitter 與 writer 共用同一規則）。 */
export function screenshotRelPath(index: number): string {
  return `screenshots/step-${String(index).padStart(2, '0')}.png`;
}
