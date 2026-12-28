import { describe, expect, it } from "vitest";
import {
  trainingChartFit,
  trainingChartSheetTop,
  trainingChartTargetScrollTop,
  type TrainingChartMeasure,
} from "@/components/training/stat-editor/training-stat-editor-layout";

/** A phone: a short window with the sheet over its lower part (sheet top at 300). */
const shortPhone: TrainingChartMeasure = {
  isMobile: true,
  modalTop: 8,
  modalBottom: 608,
  headerBottom: 72,
  backdropBottom: 608,
  panelHeight: 308,
  chartTop: 400,
  chartHeight: 296,
  scrollTop: 300,
  scrollHeight: 1400,
  clientHeight: 600,
};

describe("trainingChartSheetTop", () => {
  it("is the top of the sheet on a phone", () => {
    expect(trainingChartSheetTop(shortPhone)).toBe(300);
  });

  it("falls back to the bottom of the modal when the backdrop cannot be measured", () => {
    expect(
      trainingChartSheetTop({ ...shortPhone, backdropBottom: undefined }),
    ).toBe(300);
  });

  it("keeps a margin above the bottom of the modal on desktop", () => {
    expect(trainingChartSheetTop({ ...shortPhone, isMobile: false })).toBe(592);
  });
});

describe("trainingChartFit", () => {
  it("scales the chart to the room above the sheet", () => {
    const { scale } = trainingChartFit({
      ...shortPhone,
      chartScale: 1,
      addedPadding: 0,
    });
    expect(scale).toBeCloseTo(204 / 296);
  });

  it("adds no room when the content already scrolls far enough", () => {
    expect(
      trainingChartFit({ ...shortPhone, chartScale: 1, addedPadding: 0 })
        .addedPadding,
    ).toBe(0);
  });

  it("adds the missing room when the content is too short to scroll the chart clear", () => {
    const short = { ...shortPhone, scrollHeight: 1000 };
    expect(
      trainingChartFit({ ...short, chartScale: 1, addedPadding: 0 })
        .addedPadding,
    ).toBe(216);
  });

  it("does not count the room it added itself as content", () => {
    const withPadding = { ...shortPhone, scrollHeight: 1000 + 216 };
    expect(
      trainingChartFit({ ...withPadding, chartScale: 1, addedPadding: 216 })
        .addedPadding,
    ).toBe(216);
  });

  it("starts from the unscaled chart when it is already scaled", () => {
    const scaled = { ...shortPhone, chartHeight: 296 * 0.5 };
    expect(
      trainingChartFit({ ...scaled, chartScale: 0.5, addedPadding: 0 }).scale,
    ).toBeCloseTo(204 / 296);
  });

  it("never adds room on desktop", () => {
    expect(
      trainingChartFit({
        ...shortPhone,
        isMobile: false,
        scrollHeight: 1000,
        chartScale: 1,
        addedPadding: 216,
      }).addedPadding,
    ).toBe(0);
  });
});

describe("trainingChartTargetScrollTop", () => {
  it("centres the chart between the header and the sheet", () => {
    expect(
      trainingChartTargetScrollTop({
        isMobile: true,
        modalTop: 40,
        modalBottom: 940,
        headerBottom: 100,
        backdropBottom: 940,
        panelHeight: 380,
        chartTop: 620,
        chartHeight: 296,
        scrollTop: 400,
        scrollHeight: 1800,
        clientHeight: 900,
      }),
    ).toBe(838);
  });

  it("stays within the scroll range of the content", () => {
    expect(
      trainingChartTargetScrollTop({ ...shortPhone, scrollHeight: 700 }),
    ).toBe(100);
  });
});
