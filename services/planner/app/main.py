from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="WellnessLoop Planner", version="0.1.0")


class ActivityInput(BaseModel):
    distance_km: float = Field(gt=0, le=100)
    duration_minutes: float = Field(gt=0, le=1440)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "wellnessloop-planner"}


@app.post("/activity/summary")
def activity_summary(activity: ActivityInput) -> dict[str, float]:
    """Return arithmetic summaries only; this is not a fitness rating."""
    speed_kmh = activity.distance_km / (activity.duration_minutes / 60)
    pace_minutes_per_km = activity.duration_minutes / activity.distance_km
    return {"averageSpeedKmh": round(speed_kmh, 1), "paceMinutesPerKm": round(pace_minutes_per_km, 1)}
