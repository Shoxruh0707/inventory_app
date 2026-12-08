export type AuthChallenge = {
  challengeId: string;
  expiresAt: string;
  sentAt: number;
};

export type AuthFlowState = {
  signup: AuthChallenge | null;
  reset: AuthChallenge | null;
  resetToken: string | null;
};

export const initialAuthFlowState: AuthFlowState = {
  signup: null,
  reset: null,
  resetToken: null,
};

export type AuthFlowAction =
  | ({ type: "signupStarted" } & AuthChallenge)
  | { type: "signupCompleted" }
  | ({ type: "resetStarted" } & AuthChallenge)
  | { type: "resetVerified"; resetToken: string }
  | { type: "resetCompleted" }
  | { type: "clear" };

export function authFlowReducer(
  state: AuthFlowState,
  action: AuthFlowAction,
): AuthFlowState {
  switch (action.type) {
    case "signupStarted":
      return {
        ...state,
        signup: {
          challengeId: action.challengeId,
          expiresAt: action.expiresAt,
          sentAt: action.sentAt,
        },
      };
    case "resetStarted":
      return {
        ...state,
        reset: {
          challengeId: action.challengeId,
          expiresAt: action.expiresAt,
          sentAt: action.sentAt,
        },
      };
    case "resetVerified":
      return { ...state, resetToken: action.resetToken };
    case "signupCompleted":
    case "resetCompleted":
    case "clear":
      return initialAuthFlowState;
  }
}
