from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Learner
from app.security import read_access_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_learner(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> Learner:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing access token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized

    learner_id = read_access_token(credentials.credentials)
    learner = db.get(Learner, learner_id) if learner_id is not None else None
    if learner is None:
        raise unauthorized
    return learner


CurrentLearner = Annotated[Learner, Depends(get_current_learner)]
DatabaseSession = Annotated[Session, Depends(get_db)]
