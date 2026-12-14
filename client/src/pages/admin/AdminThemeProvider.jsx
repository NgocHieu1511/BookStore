import { useMemo } from "react";
import { App as AntdApp, ConfigProvider, theme as antdTheme } from "antd";
import { createTheme, ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import useTheme from "../../hooks/useTheme";

function AdminThemeProvider({ children }) {
  const { isDark } = useTheme();
  const muiTheme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: isDark ? "dark" : "light",
          primary: { main: isDark ? "#ffb4a6" : "#c92127" },
        },
      }),
    [isDark],
  );
  const antdConfig = useMemo(
    () => ({
      algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    }),
    [isDark],
  );

  return (
    <ConfigProvider theme={antdConfig}>
      <AntdApp>
        <MuiThemeProvider theme={muiTheme}>
          <div className="admin-theme min-h-screen">{children}</div>
        </MuiThemeProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

export default AdminThemeProvider;
