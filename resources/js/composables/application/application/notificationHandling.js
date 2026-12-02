const notificationHandling = (type, message) => {
  if (!message) {
    return
  }

  const logger = type === 'error' ? console.error : console.info
  logger(message)
}

export default notificationHandling
