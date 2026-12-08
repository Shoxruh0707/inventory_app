import React, { createContext, useContext, useReducer } from "react";
import {
  authFlowReducer,
  initialAuthFlowState,
  type AuthFlowAction,
  type AuthFlowState,
} from "./auth-flow-core";

const AuthFlowContext = createContext<{
  state: AuthFlowState;
  dispatch: React.Dispatch<AuthFlowAction>;
} | null>(null);

export function AuthFlowProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authFlowReducer, initialAuthFlowState);
  return (
    <AuthFlowContext.Provider value={{ state, dispatch }}>
      {children}
    </AuthFlowContext.Provider>
  );
}

export function useAuthFlow() {
  const value = useContext(AuthFlowContext);
  if (!value) throw new Error("Missing AuthFlowProvider");
  return value;
}
