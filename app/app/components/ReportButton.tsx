import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  Typography,
} from "@mui/material";
import Flag from "@mui/icons-material/Flag";
import type { Uuid } from "~/lib/schema";

export default function ReportButton({ activityId }: { activityId: Uuid }) {
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <>
      <IconButton
        color="error"
        onClick={() => setReportOpen(true)}
        aria-label="Report this activity"
      >
        <Flag />
      </IconButton>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)}>
        <DialogContent>
          <Typography variant="h6" gutterBottom>
            Report a Concern
          </Typography>
          <Typography>
            Please email report@example.com with your complaint, and mention
            activity ID <code>{activityId}</code>.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReportOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
