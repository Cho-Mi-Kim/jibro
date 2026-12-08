"""Report observed web vital distributions by stamped web build from the GA4 Data API."""
import argparse
from collections import Counter, defaultdict
import json
import os
import re
from urllib.request import Request, urlopen


METRICS = {"jibro_lcp": "LCP", "jibro_inp": "INP", "jibro_cls": "CLS"}


def summarize(rows):
    samples = defaultdict(Counter)
    omitted = 0
    for row in rows:
        event, version, bucket = (field["value"] for field in row["dimensionValues"])
        count = int(row["metricValues"][0]["value"])
        match = re.fullmatch(r"(le|gt)_(\d+)", bucket)
        if event not in METRICS or not re.fullmatch(r"w[0-9a-f]{32}", version) or not match:
            omitted += count
            continue
        samples[version, METRICS[event]][(match[1] == "gt", int(match[2]))] += count
    output = []
    for (version, metric), groups in sorted(samples.items()):
        total = sum(groups.values())
        seen = 0
        for (overflow, limit), count in sorted(groups.items()):
            seen += count
            if seen * 4 >= total * 3:
                output.append({"webVersion": version, "metric": metric, "samples": total,
                               "p75Bucket": (">" if overflow else "<=") + str(limit / 1000 if metric == "CLS" else limit),
                               "unit": "score" if metric == "CLS" else "ms"})
                break
    return {"byVersion": output, "unattributedSamples": omitted}


def fetch_page(property_id, token, body):
    endpoint = f"https://analyticsdata.googleapis.com/v1beta/properties/{property_id}:runReport"
    request = Request(endpoint, data=json.dumps(body).encode(), headers={"Authorization": "Bearer " + token,
                                                                        "Content-Type": "application/json"})
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def report(property_id, token, days, fetch=fetch_page):
    if not re.fullmatch(r"[1-9][0-9]*", property_id) or not 1 <= days <= 365:
        raise ValueError("Expected a numeric GA4 property and a 1–365 day window")
    dimensions = ["eventName", "customEvent:web_release", "customEvent:vital_bucket"]
    body = {"dimensions": [{"name": field} for field in dimensions], "metrics": [{"name": "eventCount"}],
            "dimensionFilter": {"filter": {"fieldName": "eventName", "inListFilter": {"values": list(METRICS)}}},
            "orderBys": [{"dimension": {"dimensionName": name}} for name in dimensions],
            "dateRanges": [{"startDate": f"{days}daysAgo", "endDate": "yesterday"}], "limit": "10000"}
    rows = []
    caveats = set()
    while True:
        result = fetch(property_id, token, body | {"offset": str(len(rows))})
        meta = result.get("metadata", {})
        for flag in ("subjectToThresholding", "dataLossFromOtherRow", "samplingMetadatas"):
            if meta.get(flag):
                caveats.add(flag)
        page = result.get("rows", [])
        rows.extend(page)
        if len(rows) >= result.get("rowCount", 0):
            break
        if not page:
            raise ValueError("Incomplete GA4 report")
    return summarize(rows) | {"completedDays": days, "reportingTimeZone": meta.get("timeZone"),
                              "ga4Caveats": sorted(caveats)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--property", required=True, help="Numeric GA4 property ID")
    parser.add_argument("--days", type=int, default=30)
    args = parser.parse_args()
    token = os.environ.get("GOOGLE_OAUTH_ACCESS_TOKEN")
    if not token:
        parser.error("Supply a read-only GA4 OAuth access token in GOOGLE_OAUTH_ACCESS_TOKEN")
    print(json.dumps(report(args.property, token, args.days), indent=2))
