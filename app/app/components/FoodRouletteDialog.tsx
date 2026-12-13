import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  IconButton,
  Typography,
} from "@mui/material";
import Close from "@mui/icons-material/Close";

import type { PollResolution } from "../services/food";

type FoodRouletteDialogProps = {
  open: boolean;
  onClose: () => void;
  restaurants: string[];
  onResolve: () => Promise<PollResolution>;
};

const COLORS = [
  "#7136D9",
  "#DDD0F7",
  "#9369DE",
  "#ECE5FB",
  "#512395",
  "#C19FEC",
];

const SIZE = 460;
const CENTER = SIZE / 2;
const RADIUS = 210;
const DURATION = 4500;

function pointAt(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;

  return {
    x: CENTER + radius * Math.cos(radians),
    y: CENTER + radius * Math.sin(radians),
  };
}

function wedgePath(start: number, end: number) {
  const first = pointAt(start, RADIUS);
  const last = pointAt(end, RADIUS);

  const largeArc = end - start > 180 ? 1 : 0;

  return [
    `M ${CENTER} ${CENTER}`,
    `L ${first.x} ${first.y}`,
    `A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${last.x} ${last.y}`,
    "Z",
  ].join(" ");
}

function splitName(name: string): string[] {
  if (name.length <= 13) {
    return [name];
  }

  const words = name.split(" ");

  if (words.length === 1) {
    return [name];
  }

  const middle = Math.ceil(words.length / 2);

  return [
    words.slice(0, middle).join(" "),
    words.slice(middle).join(" "),
  ];
}

export default function FoodRouletteDialog({
  open,
  onClose,
  restaurants,
  onResolve,
}: FoodRouletteDialogProps) {
  const [rotation, setRotation] = useState(0);
  // The angle currently drawn on screen, animated toward `rotation`.
  const [shownRotation, setShownRotation] = useState(0);
  const shownRef = useRef(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState("");
  const [error, setError] = useState("");

  const timer = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Animate the drawn angle from where it is to the new target.
  useEffect(() => {
    const from = shownRef.current;
    const to = rotation;
    if (from === to) return;

    // Jump straight back when the wheel is reset.
    if (to === 0) {
      shownRef.current = 0;
      setShownRotation(0);
      return;
    }

    const startTime = performance.now();
    let frame = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / DURATION);
      const eased = 1 - Math.pow(1 - t, 4); // fast start, slow stop
      const angle = from + (to - from) * eased;
      shownRef.current = angle;
      setShownRotation(angle);
      if (t < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [rotation]);

  // Reset the wheel when the popup opens.
  useEffect(() => {
    if (open) {
      setRotation(0);
      setSpinning(false);
      setWinner("");
      setError("");
    }

    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [open]);

  const count = restaurants.length;
  const sliceAngle = count > 0 ? 360 / count : 0;

  async function spinWheel() {
    if (spinning || winner || count < 2) {
      return;
    }

    setSpinning(true);
    setWinner("");
    setError("");

    try {
      // The backend selects and saves the official winner.
      const result = await onResolve();
      const officialWinner = result.winner.name;

      // Some polls have an automatic winner without roulette.
      if (
        result.resolved_by !== "tie_roulette" &&
        result.resolved_by !== "fail_roulette"
      ) {
        setWinner(officialWinner);
        setSpinning(false);
        return;
      }

      // Find the winning restaurant's wedge.
      const selectedIndex = restaurants.findIndex(
        (restaurant) =>
          restaurant.trim().toLowerCase() ===
          officialWinner.trim().toLowerCase()
      );

      if (selectedIndex === -1) {
        throw new Error(
          "The official winner is not on the wheel."
        );
      }

      const currentAngle =
        ((rotation % 360) + 360) % 360;

      // The first wedge starts at -90 degrees.
      // Its center is offset by half a slice from the top.
      const targetAngle =
        (360 -
          (selectedIndex + 0.5) * sliceAngle) %
        360;

      const difference =
        (targetAngle - currentAngle + 360) % 360;

      // Spin six complete rotations and land on the
      // restaurant selected by the backend.
      setRotation(
        (previous) =>
          previous + 360 * 6 + difference
      );

      timer.current = setTimeout(() => {
        setWinner(officialWinner);
        setSpinning(false);
        timer.current = null;
      }, DURATION);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resolve the food poll."
      );

      setSpinning(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={spinning ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "22px",
            bgcolor: "#F8F5FE",
            overflow: "hidden",
            position: "relative",
          },
        },
      }}
    >
      {/* CLOSE BUTTON */}
      <IconButton
        aria-label="Close roulette"
        onClick={onClose}
        disabled={spinning}
        sx={{
          position: "absolute",
          right: 10,
          top: 10,
          zIndex: 5,
          color: "#8A7A9B",
        }}
      >
        <Close />
      </IconButton>

      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          px: 3,
          pt: 4,
          pb: 4,
        }}
      >
        {/* WHEEL */}
        <Box
          sx={{
            width: "100%",
            maxWidth: SIZE,
            position: "relative",
          }}
        >
          {/* FIXED POINTER */}
          <Box
            sx={{
              position: "absolute",
              top: 0,
              left: "50%",
              transform: "translateX(-50%)",
              width: 0,
              height: 0,
              borderLeft: "16px solid transparent",
              borderRight: "16px solid transparent",
              borderTop: "28px solid #512395",
              zIndex: 4,
            }}
          />

          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            style={{
              width: "100%",
              height: "auto",
              display: "block",
              filter:
                "drop-shadow(0 8px 12px rgba(68,33,102,0.10))",
            }}
          >
            {/* WHITE OUTER BORDER */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS + 9}
              fill="#FFFFFF"
            />

            {/* ROTATING WHEEL */}
            <g
              transform={`rotate(${shownRotation} ${CENTER} ${CENTER})`}
            >
              {count === 1 && (
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill={COLORS[0]}
                />
              )}

              {count > 1 &&
                restaurants.map((restaurant, index) => {
                  const start =
                    -90 + index * sliceAngle;

                  const end = start + sliceAngle;

                  const middle =
                    (start + end) / 2;

                  const labelPoint = pointAt(
                    middle,
                    count > 8 ? 155 : 142
                  );

                  const lines = splitName(restaurant);

                  const dark = [0, 2, 4].includes(
                    index % COLORS.length
                  );

                  return (
                    <g key={`${restaurant}-${index}`}>
                      {/* WEDGE */}
                      <path
                        d={wedgePath(start, end)}
                        fill={
                          COLORS[index % COLORS.length]
                        }
                        stroke="#FFFFFF"
                        strokeWidth={3}
                      />

                      {/* RESTAURANT NAME */}
                      <text
                        x={labelPoint.x}
                        y={labelPoint.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={
                          dark
                            ? "#FFFFFF"
                            : "#38215D"
                        }
                        fontSize={count > 8 ? 10 : 12}
                        fontWeight={700}
                        transform={`rotate(${-shownRotation} ${labelPoint.x} ${labelPoint.y})`}
                      >
                        {lines.map((line, i) => (
                          <tspan
                            key={i}
                            x={labelPoint.x}
                            dy={
                              i === 0
                                ? -(lines.length - 1) * 7
                                : 14
                            }
                          >
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  );
                })}
            </g>

            {/* CENTER WHITE CIRCLE */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={42}
              fill="#FFFFFF"
            />

            <text
              x={CENTER}
              y={CENTER - 5}
              textAnchor="middle"
              fill="#6845A6"
              fontSize={9}
              letterSpacing={1}
            >
              LET'S
            </text>

            <text
              x={CENTER}
              y={CENTER + 19}
              textAnchor="middle"
              fill="#7136D9"
              fontSize={23}
              fontWeight={800}
            >
              eat!
            </text>
          </svg>
        </Box>

        {/* SPIN BUTTON */}
        <Button
          variant="contained"
          onClick={() => void spinWheel()}
          disabled={
            spinning || Boolean(winner) || count < 2
          }
          sx={{
            bgcolor: "#7136D9",
            mt: 2,
            width: 250,
            maxWidth: "90%",
            borderRadius: "13px",
            py: 1.5,
            fontSize: 16,
            fontWeight: 700,
            textTransform: "none",
            boxShadow: "none",
            "&:hover": {
              bgcolor: "#512395",
            },
          }}
        >
          {spinning
            ? "Spinning..."
            : winner
              ? "Winner selected"
              : "Spin the wheel"}
        </Button>

        <Typography
          sx={{
            mt: 1,
            color: "#88799D",
            fontSize: 12,
            textAlign: "center",
          }}
        >
          {count} restaurants. One delicious decision.
        </Typography>

        {/* ERROR MESSAGE */}
        {error && (
          <Alert
            severity="error"
            sx={{ mt: 2, width: "100%" }}
          >
            {error}
          </Alert>
        )}

        {/* OFFICIAL WINNER */}
        {winner && (
          <Typography
            role="status"
            sx={{
              mt: 2,
              fontSize: 20,
              fontWeight: 800,
              color: "#512395",
              textAlign: "center",
            }}
          >
            Winner: {winner}!
          </Typography>
        )}
      </Box>
    </Dialog>
  );
}
