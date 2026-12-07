import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";

export default function ReportButton() {
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <>
      <Button
        variant="contained"
        color="primary"
        onClick={() => setReportOpen(true)}
        sx={{
          position: "fixed",
          bottom: 16,
          right: 16,
          zIndex: 1200,
          height: 36,
          minWidth: 72,
          px: 2,
          borderRadius: 1,
          textTransform: "none",
        }}
      >
        Report
      </Button>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)}>
        <DialogContent>
          <Typography>
            Please email report@example.com with your complaint
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReportOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
