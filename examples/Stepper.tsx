import React, { useState } from 'react';

interface StepperStep {
  id: string;
  label: string;
  status?: 'pending' | 'active' | 'completed' | 'error';
}

interface StepperProps {
  steps: StepperStep[];
  currentStep?: string;
  onStepChange?: (stepId: string) => void;
  disableNavigation?: boolean;
}

export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStep = steps[0]?.id,
  onStepChange,
  disableNavigation = false,
}) => {
  const [activeStep, setActiveStep] = useState(currentStep);
  const currentIndex = steps.findIndex((s) => s.id === activeStep);

  const handleStepClick = (stepId: string, index: number) => {
    if (disableNavigation) return;
    if (index <= currentIndex || index === currentIndex + 1) {
      setActiveStep(stepId);
      onStepChange?.(stepId);
    }
  };

  const handleNext = () => {
    if (currentIndex < steps.length - 1) {
      const nextStep = steps[currentIndex + 1];
      setActiveStep(nextStep.id);
      onStepChange?.(nextStep.id);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      const prevStep = steps[currentIndex - 1];
      setActiveStep(prevStep.id);
      onStepChange?.(prevStep.id);
    }
  };

  const isCompleted = (index: number) => index < currentIndex;
  const isCurrent = (index: number) => index === currentIndex;

  return (
    <div data-testid="stepper" className="stepper">
      <div className="stepper-steps">
        {steps.map((step, index) => (
          <div
            key={step.id}
            data-testid={`stepper-step-${step.id}`}
            className={`stepper-step ${isCurrent(index) ? 'active' : ''} ${
              isCompleted(index) ? 'completed' : ''
            } ${step.status}`}
          >
            <button
              data-testid={`stepper-button-${step.id}`}
              className="stepper-button"
              onClick={() => handleStepClick(step.id, index)}
              disabled={!disableNavigation && (index > currentIndex + 1 || index === currentIndex)}
              aria-current={isCurrent(index) ? 'step' : undefined}
            >
              <span data-testid={`stepper-number-${step.id}`} className="stepper-number">
                {isCompleted(index) ? '✓' : index + 1}
              </span>
            </button>
            <span data-testid={`stepper-label-${step.id}`} className="stepper-label">
              {step.label}
            </span>

            {index < steps.length - 1 && (
              <div
                className={`stepper-connector ${isCompleted(index) ? 'completed' : ''}`}
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      <div className="stepper-controls">
        <button
          data-testid="stepper-prev-btn"
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="btn btn-secondary"
        >
          Previous
        </button>

        <span data-testid="stepper-progress" className="stepper-progress">
          Step {currentIndex + 1} of {steps.length}
        </span>

        <button
          data-testid="stepper-next-btn"
          onClick={handleNext}
          disabled={currentIndex === steps.length - 1}
          className="btn btn-primary"
        >
          Next
        </button>
      </div>
    </div>
  );
};
