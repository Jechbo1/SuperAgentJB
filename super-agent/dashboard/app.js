"use strict";

const repositoryPathInput = document.querySelector("#repository-path");
const selectRepositoryButton = document.querySelector("#select-repository");
const pathFeedback = document.querySelector("#path-feedback");

if (repositoryPathInput && pathFeedback && selectRepositoryButton) {
  repositoryPathInput.addEventListener("input", () => {
    const enteredPath = repositoryPathInput.value;
    if (enteredPath.trim().length === 0) {
      pathFeedback.textContent = "Demo path · scanning unavailable";
      return;
    }
    pathFeedback.textContent = `Path entered: ${enteredPath} · not scanned`;
  });

  selectRepositoryButton.addEventListener("click", () => {
    const enteredPath = repositoryPathInput.value.trim();
    pathFeedback.textContent = enteredPath
      ? `Selected for display only: ${enteredPath} · repository analysis disabled`
      : "Enter an illustrative repository path · no scanning will occur";
  });
}
