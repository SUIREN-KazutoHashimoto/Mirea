"""Refine chorus intervals using fixed ensemble and repeated-phrase evidence.

All time series remain in memory. The eight folds share training data, so their
agreement is evidence of consistency, not an independent confidence estimate.
"""
from dataclasses import dataclass

import numpy as np
from scipy.ndimage import uniform_filter1d


@dataclass
class Region:
    start: float
    end: float
    low: float
    high: float
    margin: float


def _runs(mask):
    changes = np.flatnonzero(np.diff(np.r_[False, mask, False]))
    return zip(changes[::2], changes[1::2])


def _snap_start(time, beats):
    nearby = beats[np.abs(beats - time) <= 0.20]
    return round(float(nearby[np.argmin(abs(nearby - time))]), 2) if nearby.size else time


def _ensemble_regions(function, vote_fraction, duration):
    chorus = uniform_filter1d(function[9], size=201)
    runner = uniform_filter1d(function[:9].max(axis=0), size=201)
    support = uniform_filter1d(vote_fraction, size=201)
    margin = chorus - runner
    mask = (chorus >= 0.48) & (margin >= 0.12) & (support >= 0.625)
    for start, end in _runs(~mask):
        if 0 < start and end < len(mask) and end - start <= 70:
            mask[start:end] = True
    regions = []
    for start, end in _runs(mask):
        if end - start >= 650:
            low, high = start / 100, min(end / 100, duration)
            if low < high:
                regions.append(Region(low, high, low, high, round(float(margin[start:end].mean()), 3)))
    return regions


def _structural_regions(segments, evidence, function, vote_fraction, beats):
    choruses = [s for s in segments if s["label"] == "chorus"]
    matches = [[] for _ in choruses]
    unmatched = []
    for region in evidence:
        overlaps = [(min(s["end"], region.end) - max(s["start"], region.start),
                     -abs(s["start"] - region.start), i) for i, s in enumerate(choruses)]
        overlap, _, index = max(overlaps, default=(0, 0, 0))
        if overlap >= 6:
            matches[index].append(region)
        else:
            unmatched.append(Region(region.start, region.end, region.low, region.high, region.margin))

    regions = []
    for segment, group in zip(choruses, matches):
        low, high = segment["start"], segment["end"]
        if group:
            first = min(group, key=lambda r: abs(r.start - low))
            last = min(group, key=lambda r: abs(r.end - high))
            start = first.start if abs(first.start - low) <= 2 else low
            end = last.end if abs(last.end - high) <= 2 else high
            start = _snap_start(start, beats)
            if end > start:
                regions.append(Region(start, end, low, high, first.margin))
        elif high - low < 6.5:
            # A short chorus cannot produce a 6.5 s run. Require agreement over
            # its existing structural label to retain it as a single interval.
            begin, end = round(low * 100), min(function.shape[1], round(high * 100))
            if end <= begin:
                continue
            chorus = function[9, begin:end].mean()
            rival = function[:9, begin:end].max(axis=0).mean()
            margin = float(chorus - rival)
            if chorus >= 0.48 and margin >= 0.12 and vote_fraction[begin:end].mean() >= 0.625:
                regions.append(Region(low, high, low, high, margin))
    # An unclaimed run may represent a chorus that crosses a coarse section
    # boundary. Consolidation on the final timeline prevents double counting.
    return sorted(regions + unmatched, key=lambda r: r.start)


def _beat_features(specs, beats):
    parts = []
    for stem in (3, 2, 0):  # vocals, accompaniment, bass
        # The pilot used one log-spectrum frame every 40 ms.
        frames = specs[stem, ::4]
        bins = np.clip(np.rint(beats * 25).astype(int), 0, len(frames))
        sums = np.empty((len(frames) + 1, frames.shape[1]), dtype=np.float32)
        sums[0] = 0
        np.cumsum(frames, axis=0, dtype=np.float32, out=sums[1:])
        pooled = (sums[bins[1:]] - sums[bins[:-1]]) / np.maximum(1, np.diff(bins))[:, None]
        pooled -= np.median(pooled, axis=0)
        pooled = np.clip(pooled / np.maximum(0.25, np.std(pooled, axis=0)), -3, 3)
        pooled /= np.maximum(1e-5, np.linalg.norm(pooled, axis=1, keepdims=True))
        parts.append(pooled)
    return np.concatenate(parts, axis=1) / np.sqrt(3)


def _project_starts(regions, beats, features):
    anchor = max(regions, key=lambda r: r.margin)
    if abs(anchor.low - anchor.start) > 2:
        return
    eligible = np.arange(12, len(features) - 25)
    ref = eligible[(beats[eligible] >= anchor.start - 0.5) & (beats[eligible] <= anchor.start + 4.5)]
    if not ref.size:
        return
    for region in regions:
        if region is anchor:
            continue
        bound = min(region.low + 24, region.high - 7)
        dest = eligible[(beats[eligible] >= region.low - 2) & (beats[eligible] <= bound)]
        if not dest.size:
            continue
        ahead, prior = np.arange(24), np.arange(-12, 0)
        after = np.einsum("akf,bkf->ab", features[ref[:, None] + ahead],
                          features[dest[:, None] + ahead]) / ahead.size
        before = np.einsum("akf,bkf->ab", features[ref[:, None] + prior],
                           features[dest[:, None] + prior]) / prior.size
        lags = beats[dest][None, :] - beats[ref][:, None]
        valid = (after >= 0.55) & (after - before >= 0.10)
        clusters = []
        for center in np.unique(lags[valid]):
            mask = valid & (np.abs(lags - center) <= 0.44)
            coverage = mask.any(axis=1).sum()
            if coverage >= 4:
                strength = after[mask].mean() * min(coverage, 8)
                offset = np.average(lags[mask], weights=after[mask])
                clusters.append((strength, offset, coverage))
        if not clusters:
            continue
        strength, offset, _ = max(clusters)
        runner = max((s for s, o, _ in clusters if abs(o - offset) > 1.1), default=0)
        proposed = anchor.start + offset
        if (strength >= 1.18 * runner and region.low - 2 <= proposed <= region.high - 8
                and proposed < region.end and abs(proposed - region.start) >= 4):
            region.start = round(float(proposed), 2)


def _timeline(segments, regions, function, labels):
    if not segments:
        return []
    # Make maximal disjoint chorus intervals first. A split ensemble vote inside
    # a structural chorus must not create duplicate markers or tiny holes.
    intervals = []
    for region in sorted(regions, key=lambda r: r.start):
        start = max(segments[0]["start"], region.start)
        end = min(segments[-1]["end"], region.end)
        if end <= start:
            continue
        if intervals and start <= intervals[-1][1]:
            intervals[-1][1] = max(end, intervals[-1][1])
        else:
            intervals.append([start, end])
    cuts = sorted({t for s in segments for t in (s["start"], s["end"])}
                  | {t for bounds in intervals for t in bounds})
    result = []
    seg_index = chorus_index = 0
    for start, end in zip(cuts, cuts[1:]):
        while seg_index + 1 < len(segments) and segments[seg_index]["end"] <= start:
            seg_index += 1
        while chorus_index < len(intervals) and intervals[chorus_index][1] <= start:
            chorus_index += 1
        segment = segments[seg_index]
        if not segment["start"] <= start < segment["end"]:
            continue
        if chorus_index < len(intervals) and intervals[chorus_index][0] <= start:
            label = "chorus"
        elif segment["label"] != "chorus":
            label = segment["label"]
        else:
            begin = min(function.shape[1] - 1, max(0, round(start * 100)))
            stop = max(begin + 1, min(function.shape[1], round(end * 100)))
            label = labels[int(function[:9, begin:stop].mean(axis=1).argmax())]
        if result and result[-1]["label"] == label and result[-1]["end"] == start:
            result[-1]["end"] = end
        else:
            result.append({"start": start, "end": end, "label": label})
    return result


def refine_choruses(segments, function, vote_fraction, beats, specs, duration, labels):
    evidence = _ensemble_regions(function, vote_fraction, duration)
    regions = _structural_regions(segments, evidence, function, vote_fraction, beats)
    if len(regions) >= 2 and beats.size >= 40:
        _project_starts(regions, beats, _beat_features(specs, beats))
    baselines = {
        "application": [{"start": s["start"], "end": s["end"]}
                        for s in segments if s["label"] == "chorus"],
        "pilot": [{"start": r.start, "end": r.end} for r in evidence],
    }
    return _timeline(segments, regions, function, labels), baselines
