import { createContext, useContext } from 'react'

/** Whether the mobile bottom nav is currently slid away, so floating controls can drop into its place. */
export const NavHiddenContext = createContext(false)

export const useNavHidden = () => useContext(NavHiddenContext)
